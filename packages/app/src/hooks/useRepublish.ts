import { useCallback, useEffect, useRef, useState } from 'react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { decodeJwtPayloadSub } from '~/helpers/jwtPayload'
import * as api from '~/helpers/republishApi'
import type {
  ApprovalBatch,
  Candidate,
  Migration,
  MigrationTest,
  SelectionBody,
  TestResult,
} from '~/helpers/republishApi'
import { backgroundSession } from '~/helpers/republishSigning'
import { isInspected } from '~/helpers/republishView'

/**
 * One Re-publish, read from the server and kept current by polling (call 3): every 3 s while the
 * server is finding or reading posts, every 15 s while it publishes or a pause finishes, never
 * otherwise, and never while the page is hidden. The tab rebuilds from this alone, so closing the
 * page mid-flow loses nothing.
 */

const FAST = new Set<Migration['status']>(['verifying', 'discovering', 'inspecting'])
const FAST_MS = 3_000
const SLOW_MS = 15_000
const SELECTION_DEBOUNCE_MS = 600

export function pollDelay(m: Migration | null): number | null {
  if (!m) return null
  // Verifying waits on the author's Check; only a check in flight moves on its own.
  if (m.status === 'verifying') return m.linkBack.state === 'checking' ? FAST_MS : null
  if (FAST.has(m.status)) return FAST_MS
  if (m.status === 'running') return SLOW_MS
  if (m.status === 'paused' && m.progress.publishing > 0) return SLOW_MS
  return null
}

/** The newest Re-publish that is still going, else the newest one. */
export function pickMigration(list: Migration[]): Migration | null {
  const sorted = [...list].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || b.id - a.id)
  return sorted.find((m) => m.status !== 'cancelled' && m.status !== 'failed') ?? sorted[0] ?? null
}

const countsKey = (m: Migration) => JSON.stringify([m.counts, m.approvedCount, m.progress])

export type UseRepublish = ReturnType<typeof useRepublish>

export function useRepublish({
  pipelineId,
  migrationId,
  enabled,
}: {
  pipelineId: number | null
  /** The Re-publish to open when there is no pipeline yet (`/auto-publish/republish/:id`). */
  migrationId?: number | null
  enabled: boolean
}) {
  const { ensureSession, token, sessionAddress } = useBillingSession()
  const [migration, setMigration] = useState<Migration | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [tests, setTests] = useState<MigrationTest[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const readKey = useRef<string | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // The wallet whose Re-publish this is: the one the last read was signed in as. It stays when the
  // connected account changes (which clears the session), so the confirm can name it.
  const [wallet, setWallet] = useState<string | null>(null)
  const walletRef = useRef<string | null>(null)
  const sessionRef = useRef({ token, sessionAddress })
  sessionRef.current = { token, sessionAddress }

  const record = useCallback((t: string) => {
    const sub = decodeJwtPayloadSub(t)?.toLowerCase() ?? null
    if (sub && !walletRef.current) {
      walletRef.current = sub
      setWallet(sub)
    }
    return t
  }, [])

  const session = useCallback(async () => {
    const t = await ensureSession()
    if (!t) throw new Error('Sign in to billing to re-publish a site.')
    return record(t)
  }, [ensureSession, record])

  /** For reads nobody pressed for: never prompts once the wallet is known; null means skip. */
  const quietSession = useCallback(async (): Promise<string | null> => {
    const read = backgroundSession(sessionRef.current.token, sessionRef.current.sessionAddress, walletRef.current)
    if (read.kind === 'token') return record(read.token)
    if (read.kind === 'skip') return null
    return session()
  }, [record, session])

  /** Candidates and tests follow the counts: read again only when they moved. */
  const readLists = useCallback(
    async (token: string, m: Migration, force = false) => {
      if (!isInspected(m)) return
      const key = `${m.id}:${countsKey(m)}`
      if (!force && readKey.current === key) return
      readKey.current = key
      const [list, done] = await Promise.all([api.listAllCandidates(token, m.id), api.listTests(token, m.id)])
      if (!alive.current) return
      setCandidates(list)
      setTests(done)
    },
    [],
  )

  const adopt = useCallback(
    async (m: Migration | null, token?: string, force = false) => {
      if (!alive.current) return
      setMigration(m)
      if (m) await readLists(token ?? (await session()), m, force)
      else {
        setCandidates([])
        setTests([])
      }
    },
    [readLists, session],
  )

  const refresh = useCallback(async (force = false) => {
    if (!enabled) return
    try {
      const token = await quietSession()
      if (!token) return
      let m: Migration | null = null
      if (migrationId != null) m = await api.getMigration(token, migrationId)
      else if (pipelineId != null) m = pickMigration(await api.listMigrations(token, pipelineId))
      await adopt(m, token, force)
      setError(null)
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : String(err))
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [adopt, enabled, migrationId, pipelineId, quietSession])

  /** Reads the Re-publish and its lists again even when no count moved (a map save, Try again). */
  const reread = useCallback(() => refresh(true), [refresh])

  useEffect(() => {
    readKey.current = null
    setLoading(enabled)
    void refresh()
  }, [refresh, enabled])

  // Polling: one timer at a time, none while hidden; coming back reads at once.
  const delay = pollDelay(migration)
  useEffect(() => {
    if (!enabled || delay == null) return
    let timer: number | undefined
    const tick = () => {
      if (document.visibilityState === 'hidden') return
      timer = window.setTimeout(async () => {
        await refresh()
      }, delay)
    }
    const onVisible = () => {
      window.clearTimeout(timer)
      if (document.visibilityState === 'visible') void refresh()
    }
    tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
    // `migration` changes on every read, so each read schedules the next.
  }, [delay, enabled, migration, refresh])

  /** Runs a call that answers with the Re-publish, and adopts it. */
  const act = useCallback(
    async (call: (token: string) => Promise<Migration>, force = false): Promise<Migration | null> => {
      setBusy(true)
      setError(null)
      try {
        const token = await session()
        const m = await call(token)
        await adopt(m, token, force)
        return m
      } catch (err) {
        if (alive.current) setError(err instanceof Error ? err.message : String(err))
        throw err
      } finally {
        if (alive.current) setBusy(false)
      }
    },
    [adopt, session],
  )

  const create = useCallback(
    (body: { sourceUrl: string; publicationSeedUid: string; pipelineId?: number }) =>
      act((token) => api.createMigration(token, body)),
    [act],
  )

  const idRef = useRef<number | null>(null)
  idRef.current = migration?.id ?? null
  const need = useCallback(() => {
    if (idRef.current == null) throw new Error('No Re-publish yet.')
    return idRef.current
  }, [])

  const verify = useCallback(() => act((token) => api.verifyMigration(token, need())), [act, need])
  const addSources = useCallback(
    (body: { listingUrls?: string[]; urls?: string[] }) => act((token) => api.addSources(token, need(), body)),
    [act, need],
  )
  const pause = useCallback(() => act((token) => api.pause(token, need())), [act, need])
  const resume = useCallback(() => act((token) => api.resume(token, need())), [act, need])
  const cancel = useCallback(() => act((token) => api.cancel(token, need())), [act, need])

  // Selection writes on change, debounced (call 4). The last write wins; its answer re-reads the
  // candidates, whose `selected` the server set.
  const pendingSelection = useRef<number | undefined>(undefined)
  const [selectionSaving, setSelectionSaving] = useState(false)
  useEffect(() => () => window.clearTimeout(pendingSelection.current), [])
  const setSelection = useCallback(
    (body: SelectionBody) => {
      window.clearTimeout(pendingSelection.current)
      setSelectionSaving(true)
      pendingSelection.current = window.setTimeout(() => {
        void act((token) => api.putSelection(token, need(), body), true)
          .catch(() => undefined)
          .finally(() => alive.current && setSelectionSaving(false))
      }, SELECTION_DEBOUNCE_MS)
    },
    [act, need],
  )

  /** Runs each test in turn, like any Run test, and returns them as they ran. */
  const test = useCallback(
    async (candidateIds: number[], onResult?: (r: TestResult, candidateId: number) => void) => {
      const results: TestResult[] = []
      setBusy(true)
      setError(null)
      try {
        const token = await session()
        const mid = need()
        for (const candidateId of candidateIds) {
          const r = await api.testCandidate(token, mid, candidateId)
          results.push(r)
          onResult?.(r, candidateId)
        }
        const done = await api.listTests(token, mid)
        if (alive.current) setTests(done)
      } catch (err) {
        if (alive.current) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (alive.current) setBusy(false)
      }
      return results
    },
    [need, session],
  )

  /** The batch to sign, for the press (call 4): the app never computes it. */
  const readApproval = useCallback(async (): Promise<ApprovalBatch> => {
    const token = await session()
    return api.getApproval(token, need())
  }, [need, session])

  /** The batch for the head and the confirm's opening read: null when the session isn't this wallet's. */
  const peekApproval = useCallback(async (): Promise<ApprovalBatch | null> => {
    const token = await quietSession()
    return token ? api.getApproval(token, need()) : null
  }, [need, quietSession])

  const approve = useCallback(
    async (body: { expectedCount: number; listHash: string; message: string; signature: string }) => {
      const token = await session()
      const res = await api.approve(token, need(), body)
      await adopt(res.migration, token, true)
      return res
    },
    [adopt, need, session],
  )

  return {
    migration,
    candidates,
    tests,
    loading,
    error,
    busy,
    selectionSaving,
    wallet,
    refresh,
    reread,
    create,
    verify,
    addSources,
    setSelection,
    test,
    pause,
    resume,
    cancel,
    readApproval,
    peekApproval,
    approve,
  }
}
