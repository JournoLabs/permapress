import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motionMs } from '~/helpers/motion'

// After a batch's last fade, how long to keep its rows marked. Covers a row whose own data is
// still loading: `ArrivingRow` waits up to 2 s for it before it opens.
const CLEAR_AFTER_MS = 2500

/**
 * Rows that arrive while the author is looking (0166). Returns each new row's fade delay in ms,
 * keyed by id; rows not in the map draw as they are.
 *
 * Nothing animates until the list has `settled` once (M1: first load is static). After that, any id
 * that wasn't in the previous render is new. A batch fades in in list order: the first fade starts
 * `--motion-fade-lead` before the slots finish opening, then `--motion-stagger` apart, the gaps never
 * adding up to more than `--motion-stagger-budget`.
 */
function useArrivingRows(ids: string[], settled: boolean): Map<string, number> {
  const seen = useRef<Set<string> | null>(null)
  const [arrivals, setArrivals] = useState<Map<string, number>>(() => new Map())
  const timers = useRef<number[]>([])
  const key = ids.join('\0')

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  useLayoutEffect(() => {
    if (seen.current === null) {
      if (settled) seen.current = new Set(ids)
      return
    }
    const fresh = ids.filter((id) => !seen.current!.has(id))
    seen.current = new Set(ids)
    if (!fresh.length) return

    const enter = motionMs('--motion-enter')
    const fade = motionMs('--motion-fade')
    const firstFade = Math.max(0, enter - motionMs('--motion-fade-lead'))
    const budget = motionMs('--motion-stagger-budget')
    const stagger =
      fresh.length > 1 ? Math.min(motionMs('--motion-stagger'), budget / (fresh.length - 1)) : 0

    setArrivals((prev) => {
      const next = new Map(prev)
      fresh.forEach((id, k) => next.set(id, Math.round(firstFade + k * stagger)))
      return next
    })
    const total = firstFade + (fresh.length - 1) * stagger + fade
    // Not cleared when the next batch arrives: each batch unmarks only its own rows.
    const timer = window.setTimeout(() => {
      setArrivals((prev) => {
        const next = new Map(prev)
        fresh.forEach((id) => next.delete(id))
        return next
      })
    }, total + CLEAR_AFTER_MS)
    timers.current.push(timer)
    // `key` stands in for `ids`: `useItems` hands back a new array on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settled])

  return arrivals
}

// More than this leaving at once is a different list (an account switch, a reset), not something
// the author watched go: those rows drop at once.
const MAX_LEAVING = 6

type Leaving<T> = {
  item: T
  /** The ids that came before it when it left, nearest first, so it can keep its place. */
  before: string[]
}

type Snapshot<T> = { key: string; ids: string[]; items: Map<string, T> }

/**
 * Rows that leave while the author is looking (0166, 0168). A row removed from `items` stays drawn
 * where it was, flagged as leaving, until `ArrivingRow` has faded it and closed its gap and calls
 * `onLeft`. Returns the rows to draw, in order, and the ids that are leaving.
 *
 * Worked out during render, not in an effect: a row that dropped out of the list for even one commit
 * would unmount, and its own `useItem` would come back empty.
 *
 * Nothing leaves with motion until the list has `settled` once. A row that comes back while it is
 * still leaving (Undo) stops leaving.
 */
function useLeavingRows<T>(
  items: T[],
  idOf: (item: T) => string,
  settled: boolean,
): { rows: T[]; leaving: Set<string>; onLeft: (id: string) => void } {
  const ids = items.map(idOf)
  const key = ids.join('\0')
  const [armed, setArmed] = useState(false)
  const [prev, setPrev] = useState<Snapshot<T>>(() => ({
    key,
    ids,
    items: new Map(items.map((i) => [idOf(i), i])),
  }))
  const [leaving, setLeaving] = useState<Map<string, Leaving<T>>>(() => new Map())

  if (settled && !armed) setArmed(true)

  if (key !== prev.key) {
    const present = new Set(ids)
    const next = new Map(leaving)
    for (const id of next.keys()) if (present.has(id)) next.delete(id)
    const gone = armed ? prev.ids.filter((id) => !present.has(id) && !next.has(id)) : []
    if (gone.length > 0 && gone.length <= MAX_LEAVING) {
      for (const id of gone) {
        const at = prev.ids.indexOf(id)
        next.set(id, { item: prev.items.get(id)!, before: prev.ids.slice(0, at).reverse() })
      }
    }
    setLeaving(next)
    setPrev({ key, ids, items: new Map(items.map((i) => [idOf(i), i])) })
  }

  const onLeft = useCallback((id: string) => {
    setLeaving((cur) => {
      if (!cur.has(id)) return cur
      const next = new Map(cur)
      next.delete(id)
      return next
    })
  }, [])

  const rows = items.slice()
  const order = ids.slice()
  for (const [id, entry] of leaving) {
    const anchor = entry.before.find((b) => order.includes(b))
    const at = anchor === undefined ? 0 : order.indexOf(anchor) + 1
    rows.splice(at, 0, entry.item)
    order.splice(at, 0, id)
  }

  return { rows, leaving: new Set(leaving.keys()), onLeft }
}

export type ListMotion<T> = {
  /** The rows to draw, in order: the list's own plus any still leaving. */
  rows: T[]
  /** Each arriving row's fade delay in ms, keyed by id (`ArrivingRow`'s `delayMs`). */
  arrivals: Map<string, number>
  leaving: Set<string>
  onLeft: (id: string) => void
}

/**
 * A list's arrivals and departures (0166, 0168), for `ArrivingRow`. Both halves read the same ids and
 * the same `settled`: nothing moves until the list has settled once.
 */
export function useListMotion<T>(items: T[], idOf: (item: T) => string, settled: boolean): ListMotion<T> {
  const arrivals = useArrivingRows(items.map(idOf), settled)
  const { rows, leaving, onLeft } = useLeavingRows(items, idOf, settled)
  return { rows, arrivals, leaving, onLeft }
}
