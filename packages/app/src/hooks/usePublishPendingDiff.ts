import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from '@seedprotocol/react'
import { BaseDb, metadata } from '@seedprotocol/sdk'
import { eq, or } from 'drizzle-orm'
import {
  getPublishPendingDiff,
  getSeedPublishState,
  type GetPublishPendingDiffResult,
  type SeedPublishState,
} from '@seedprotocol/sdk'
import {
  PUBLISH_PENDING_DIFF_REFRESH_EVENT,
  type PublishPendingDiffRefreshDetail,
} from '~/helpers/requestPublishPendingDiffRefresh'
import { countPendingPublishValueChanges } from '~/helpers/publishPendingPropertyValuesDiffer'
import { ensurePublishValueBaseline, publishValueBaselineFor } from '~/helpers/publishValueBaseline'
import { perfCount, perfSpan } from '~/helpers/perfProfile'
import { createSharedLoads } from '~/helpers/sharedLoads'

const emptyDiff: GetPublishPendingDiffResult = {
  pendingProperties: [],
  lastPublishedVersionUid: null,
  lastVersionPublishedAt: null,
}

const emptyPublishState: SeedPublishState = {
  status: 'draft',
  seedAttestationUid: null,
  versionAttestationUid: null,
  explorerUid: null,
  lastAttestedAtMs: null,
  revokedAt: null,
}

/** Extra reads when diff is still pending — publish pipeline may commit metadata uid on later microtasks. */
const PENDING_DIFF_MICROTASK_RETRIES = 4

type MetadataRowLike = {
  localId?: string | null
  uid?: string | null
  propertyName?: string | null
}

async function getPublishPendingDiffResolved(
  ids: { seedLocalId?: string; seedUid?: string },
): Promise<GetPublishPendingDiffResult> {
  let diff = await getPublishPendingDiff(ids)
  for (let i = 0; i < PENDING_DIFF_MICROTASK_RETRIES && diff.pendingProperties.length > 0; i++) {
    await new Promise<void>((resolve) => queueMicrotask(resolve))
    diff = await getPublishPendingDiff(ids)
    if (diff.pendingProperties.length === 0) break
  }
  return diff
}

type PendingDiffLoad = { diff: GetPublishPendingDiffResult; publishState: SeedPublishState }

/** Requests for one seed this close together share one read. */
const COALESCE_MS = 25

async function readPendingDiff(ids: { seedLocalId?: string; seedUid?: string }): Promise<PendingDiffLoad> {
  perfCount('pendingDiff.read')
  const end = perfSpan('pendingDiff.read')
  try {
    const diff = await getPublishPendingDiffResolved(ids)
    let publishState = emptyPublishState
    try {
      publishState = await getSeedPublishState(ids)
    } catch {
      // Keep the draft state; the diff is still good.
    }
    end()
    return { diff, publishState }
  } catch (err) {
    end({ error: true })
    throw err
  }
}

/**
 * Every hook showing a seed shares its reads. A hook mounts with an `ids` load and a `metadata`
 * load at once, and the edit and checks pages run several hooks for the same seeds, so each change
 * read the same diff two to eight times.
 */
const loadPendingDiff = createSharedLoads<PendingDiffLoad>(COALESCE_MS)

/** Loads that `hold` defers: the ones a Publish sets off by writing the seed's rows. */
const HELD_REASONS = new Set(['ids', 'metadata', 'visible'])

type Args = {
  seedLocalId: string | undefined
  seedUid?: string | null
  /**
   * While true (this seed's Publish is running), loads set off by its rows changing wait, and the
   * first one waiting runs when it turns false. A Publish rewrites the rows many times, and each
   * read during `creatingAttestations` took seconds. Explicit refreshes still run.
   */
  hold?: boolean
}

/**
 * Loads local pending publish diff and canonical on-chain vs draft state from the SDK.
 */
export function usePublishPendingDiff({ seedLocalId, seedUid, hold = false }: Args) {
  const [data, setData] = useState<GetPublishPendingDiffResult>(emptyDiff)
  const [seedPublishState, setSeedPublishState] =
    useState<SeedPublishState>(emptyPublishState)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  /** After a successful fetch for a seed key, background refreshes skip `loading` so dots don’t flash off. */
  const lastSuccessKeyRef = useRef<string | null>(null)
  const holdRef = useRef(hold)
  /** A load was held back while `hold` was set. */
  const heldRef = useRef(false)

  const metadataLiveQuery = useMemo(() => {
    if (!BaseDb.isAppDbReady() || (!seedLocalId && !seedUid)) return null
    const db = BaseDb.getAppDb()
    if (!db) return null
    const whereClause =
      seedLocalId && seedUid
        ? or(eq(metadata.seedLocalId, seedLocalId), eq(metadata.seedUid, seedUid))
        : seedLocalId
          ? eq(metadata.seedLocalId, seedLocalId)
          : eq(metadata.seedUid, seedUid!)
    return db.select().from(metadata).where(whereClause)
  }, [seedLocalId, seedUid])

  const seedMetadataRows = useLiveQuery(metadataLiveQuery)

  const metadataAttestationFingerprint = useMemo(() => {
    if (!seedMetadataRows?.length) return ''
    return [...seedMetadataRows]
      .map((r) => {
        const row = r as MetadataRowLike
        const pn = row.propertyName ?? ''
        const lid = row.localId ?? ''
        const u = row.uid ?? ''
        return `${pn}\0${lid}\0${u}`
      })
      .sort()
      .join('|')
  }, [seedMetadataRows])

  /** `reason` names the trigger in the profile (helpers/perfProfile.ts). */
  const load = useCallback(async (reason: string) => {
    if (!seedLocalId && !seedUid) {
      lastSuccessKeyRef.current = null
      setData(emptyDiff)
      setSeedPublishState(emptyPublishState)
      setLoading(false)
      setError(null)
      return
    }
    const idsKey = `${seedLocalId ?? ''}\0${seedUid ?? ''}`
    // A held hook has shown a diff already; one that has never loaded loads now.
    if (holdRef.current && HELD_REASONS.has(reason) && lastSuccessKeyRef.current !== null) {
      if (!heldRef.current) perfCount(`pendingDiff.held(${reason})`)
      heldRef.current = true
      return
    }
    const isBackgroundRefresh = lastSuccessKeyRef.current === idsKey
    if (!isBackgroundRefresh) {
      setLoading(true)
    }
    setError(null)
    perfCount(`pendingDiff.refresh(${reason})`)
    const end = perfSpan('pendingDiff.load', { reason, background: isBackgroundRefresh })
    try {
      const ids = {
        seedLocalId: seedLocalId || undefined,
        seedUid: seedUid ?? undefined,
      }
      const { diff, publishState } = await loadPendingDiff(idsKey, () => readPendingDiff(ids))
      // Saved here, under the seed that was read, before the render that counts against it. While
      // the ids change, a render can still hold the previous seed's diff.
      ensurePublishValueBaseline(seedLocalId || seedUid || '', diff.lastPublishedVersionUid, diff.pendingProperties)
      setData(diff)
      lastSuccessKeyRef.current = idsKey
      setSeedPublishState(publishState)
    } catch (e) {
      end({ error: true })
      setError(e instanceof Error ? e : new Error(String(e)))
      setData(emptyDiff)
      setSeedPublishState(emptyPublishState)
      lastSuccessKeyRef.current = null
    } finally {
      end()
      setLoading(false)
    }
  }, [seedLocalId, seedUid])
  const refresh = useCallback(() => load('call'), [load])

  // Declared before the effects that load, so they see this render's `hold`.
  useEffect(() => {
    holdRef.current = hold
    if (hold || !heldRef.current) return
    heldRef.current = false
    void load('released')
  }, [hold, load])

  useEffect(() => {
    void load('ids')
  }, [load])

  /** Row count alone misses in-place `metadata.uid` backfill; fingerprint includes per-row uids. */
  useEffect(() => {
    if (seedMetadataRows === undefined) return
    void load('metadata')
  }, [metadataAttestationFingerprint, load])

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') void load('visible')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])

  useEffect(() => {
    const onRefreshRequest = (ev: Event) => {
      const detail = (ev as CustomEvent<PublishPendingDiffRefreshDetail>).detail
      const target = detail?.seedLocalId
      /** UID-only subscribers have `seedLocalId` undefined — still refresh when an event names a concrete local id. */
      if (target != null && seedLocalId != null && target !== seedLocalId) return
      void load('event')
    }
    window.addEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, onRefreshRequest)
    return () => window.removeEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, onRefreshRequest)
  }, [load, seedLocalId])

  const isPublishedDisplay = useMemo(
    () => seedPublishState.status === 'onchain',
    [seedPublishState.status],
  )

  const baselineSeedKey = seedLocalId || seedUid || ''
  const publishValueBaseline = useMemo(
    () =>
      publishValueBaselineFor(
        baselineSeedKey,
        data.lastPublishedVersionUid,
        data.pendingProperties,
      ),
    [baselineSeedKey, data.lastPublishedVersionUid, data.pendingProperties],
  )

  const pendingValueChangeCount = useMemo(
    () =>
      countPendingPublishValueChanges(data.pendingProperties, publishValueBaseline?.values),
    [data.pendingProperties, publishValueBaseline],
  )

  return {
    pendingDiff: data,
    pendingValueChangeCount,
    publishValueBaseline,
    pendingDiffLoading: loading,
    pendingDiffError: error,
    refreshPendingDiff: refresh,
    isPublishedDisplay,
    /** Best EAS explorer UID (seed → version → metadata), from `getSeedPublishState`. */
    explorerUid: seedPublishState.explorerUid,
    seedPublishState,
  }
}

export type PublishPendingDiffContextValue = ReturnType<typeof usePublishPendingDiff>
