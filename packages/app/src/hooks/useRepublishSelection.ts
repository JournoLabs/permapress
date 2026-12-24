import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Candidate, Migration, SelectionBody } from '~/helpers/republishApi'
import { parseUnassignedAuthor, unassignedAuthorBody, type UnassignedAuthor } from '~/helpers/unassignedAuthor'

/** 0327: the selection is written this long after the last change. */
export const SELECTION_DEBOUNCE_MS = 600

export type SelectionMode = 'all' | 'window' | 'manual'

type Range = { from: string; to: string }
type Draft = Range & {
  mode: SelectionMode
  /** Posts I pick: the ticked ids. */
  picked: ReadonlySet<number>
  /** The author's rule for a name with no entry; null follows the pipeline's. */
  rule: UnassignedAuthor | null
}

const day = (c: Candidate) => c.datePublished?.slice(0, 10) ?? null
export const inRange = (c: Candidate, { from, to }: Range) => {
  const d = day(c)
  return d != null && (!from || d >= from) && (!to || d <= to)
}
/** The posts Which posts lists: a preset ticks only these. */
export const selectableRows = (candidates: Candidate[]) => candidates.filter((c) => c.state === 'inspected')

function serverDraft(m: Migration | null, candidates: Candidate[], lastRange: Range | null): Draft {
  const stored = m?.selection
  const dated = selectableRows(candidates).map(day).filter((d): d is string => d != null).sort()
  const range =
    stored?.mode === 'window'
      ? { from: stored.from, to: stored.to }
      : (lastRange ?? { from: dated[0] ?? '', to: dated[dated.length - 1] ?? '' })
  return {
    mode: stored?.mode ?? 'all',
    ...range,
    picked: new Set(candidates.filter((c) => c.selected).map((c) => c.id)),
    rule: m?.unassignedAuthor ? parseUnassignedAuthor(m) : null,
  }
}

function tickedIds(draft: Draft, candidates: Candidate[], mode = draft.mode): Set<number> {
  if (mode === 'manual') return new Set(draft.picked)
  const rows = selectableRows(candidates)
  return new Set((mode === 'all' ? rows : rows.filter((c) => inRange(c, draft))).map((c) => c.id))
}

function bodyOf(draft: Draft): SelectionBody {
  const rule = draft.rule ? unassignedAuthorBody(draft.rule) : {}
  if (draft.mode === 'all') return { mode: 'all', ...rule }
  if (draft.mode === 'window') return { mode: 'window', from: draft.from, to: draft.to, ...rule }
  return { mode: 'manual', picked: [...draft.picked], ...rule }
}

export type RepublishSelection = ReturnType<typeof useRepublishSelection>

/**
 * The posts a Re-publish publishes, for Posts found and Which posts alike. A change is a draft over
 * the server's copy: it shows at once, is written after `SELECTION_DEBOUNCE_MS` (or on leaving), and
 * goes when the server has answered, so what's ticked is then what the server holds. A refused
 * write goes too: the ticks never say more than what would publish.
 */
export function useRepublishSelection({
  m,
  candidates,
  save,
  unassignedDefault,
}: {
  m: Migration | null
  candidates: Candidate[]
  /** Writes the selection and resolves once the Re-publish and its candidates are read again. */
  save: (migrationId: number, body: SelectionBody) => Promise<unknown>
  unassignedDefault: UnassignedAuthor
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const lastRange = useRef<Range | null>(null)
  const shown = useMemo(() => draft ?? serverDraft(m, candidates, lastRange.current), [candidates, draft, m])

  // Handlers read these, so two changes before a render build on each other.
  const draftRef = useRef<Draft | null>(null)
  const latest = useRef({ m, candidates, save })
  latest.current = { m, candidates, save }
  const pending = useRef<{ timer: number; send: () => void } | null>(null)
  const alive = useRef(true)

  const flush = useCallback(() => {
    if (!pending.current) return
    window.clearTimeout(pending.current.timer)
    pending.current.send()
  }, [])

  const change = useCallback((edit: (now: Draft) => Partial<Draft>) => {
    const { m, candidates } = latest.current
    if (!m) return
    const now = draftRef.current ?? serverDraft(m, candidates, lastRange.current)
    const next = { ...now, ...edit(now) }
    if (next.mode === 'window') lastRange.current = { from: next.from, to: next.to }
    draftRef.current = next
    setDraft(next)
    window.clearTimeout(pending.current?.timer)
    const send = () => {
      pending.current = null
      void latest.current
        .save(m.id, bodyOf(next))
        .catch(() => undefined)
        .finally(() => {
          // A change made since is a newer draft: it stays, and its own write is waiting.
          if (!alive.current || draftRef.current !== next) return
          draftRef.current = null
          setDraft(null)
        })
    }
    pending.current = { timer: window.setTimeout(send, SELECTION_DEBOUNCE_MS), send }
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      flush()
    }
  }, [flush])

  const tick = useCallback(
    (ids: number[], on: boolean) =>
      change((now) => {
        const picked = tickedIds(now, latest.current.candidates)
        for (const id of ids) {
          if (on) picked.add(id)
          else picked.delete(id)
        }
        return { mode: 'manual', picked }
      }),
    [change],
  )
  /** Posts I pick starts empty (UX §3). */
  const choose = useCallback(
    (mode: SelectionMode) => change(() => (mode === 'manual' ? { mode, picked: new Set<number>() } : { mode })),
    [change],
  )
  const setRange = useCallback((range: Partial<Range>) => change(() => ({ mode: 'window', ...range })), [change])
  const setUnassigned = useCallback((rule: UnassignedAuthor) => change(() => ({ rule })), [change])

  const selected = useMemo(() => tickedIds(shown, candidates), [candidates, shown])
  return {
    mode: shown.mode,
    from: shown.from,
    to: shown.to,
    selected,
    unassigned: shown.rule ?? unassignedDefault,
    /** From the first change until the server has answered the last one. */
    saving: draft != null,
    tick,
    choose,
    setRange,
    setUnassigned,
  }
}
