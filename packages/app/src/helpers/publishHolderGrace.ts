import type { PublishLockHolder } from '@seedprotocol/publish'

/*
 * What the card shows as each publish's holder, from what the lock reads (0304). A read of `'none'`
 * usually means the lock is moving from a closing tab to the next, so the row keeps the holder it
 * last showed for `graceMs` and the lock is read once more when that ends. Only a `'none'` that
 * outlasts it is shown. A seed with no holder shown counts as this tab's, so a row first read as
 * `'none'` stays this tab's for the grace.
 */

export const NONE_GRACE_MS = 5_000

export type ShownHolders = ReadonlyMap<string, PublishLockHolder>

export function createHolderGrace(options: {
  /** Reads the seed's holder again when its grace ends. */
  reread: (seedLocalId: string) => void
  /** Called with the shown holders when they change. */
  onChange: (shown: ShownHolders) => void
  graceMs?: number
  setTimer?: (run: () => void, ms: number) => unknown
  clearTimer?: (timer: unknown) => void
}) {
  const graceMs = options.graceMs ?? NONE_GRACE_MS
  const setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms))
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>))
  let shown = new Map<string, PublishLockHolder>()
  const timers = new Map<string, unknown>()
  /** Seeds whose grace ended: their next `'none'` read is shown at once. */
  const expired = new Set<string>()

  const show = (seedLocalId: string, holder: PublishLockHolder | undefined) => {
    if (shown.get(seedLocalId) === holder) return
    const next = new Map(shown)
    if (holder === undefined) next.delete(seedLocalId)
    else next.set(seedLocalId, holder)
    shown = next
    options.onChange(shown)
  }

  const stopTimer = (seedLocalId: string) => {
    if (!timers.has(seedLocalId)) return
    clearTimer(timers.get(seedLocalId))
    timers.delete(seedLocalId)
  }

  return {
    /** A read of the seed's holder. */
    read(seedLocalId: string, holder: PublishLockHolder): void {
      if (holder !== 'none') {
        stopTimer(seedLocalId)
        expired.delete(seedLocalId)
        show(seedLocalId, holder)
        return
      }
      if (expired.has(seedLocalId)) {
        show(seedLocalId, 'none')
        return
      }
      if (timers.has(seedLocalId)) return
      timers.set(
        seedLocalId,
        setTimer(() => {
          timers.delete(seedLocalId)
          expired.add(seedLocalId)
          options.reread(seedLocalId)
        }, graceMs),
      )
    },
    /** Forgets every seed not in `seedLocalIds`: its publish is no longer in progress. */
    keep(seedLocalIds: ReadonlySet<string>): void {
      for (const id of [...timers.keys()]) if (!seedLocalIds.has(id)) stopTimer(id)
      for (const id of [...expired]) if (!seedLocalIds.has(id)) expired.delete(id)
      for (const id of [...shown.keys()]) if (!seedLocalIds.has(id)) show(id, undefined)
    },
    shown(): ShownHolders {
      return shown
    },
  }
}
