import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react'
import { failureToast, undoAfterToast } from '~/helpers/toast'

/**
 * Save-on-flip for a set of switches (0220): the switch moves at once, the save follows, and
 * the toast offers Undo. A failed save puts the switch back and says why.
 */
export function useSwitchSave<T extends Record<string, unknown>, K extends keyof T & string>({
  value,
  setValue,
  save,
}: {
  value: T | null
  setValue: Dispatch<SetStateAction<T | null>>
  /** Sends one switch; resolves to the server's state. */
  save: (key: K, next: boolean) => Promise<T>
}) {
  // Read at flip time, so Undo returns to what the owner saw, not to a stale render.
  const current = useRef(value)
  current.current = value

  // Saves of different switches overlap. Each response is the whole server state, but it only
  // speaks for its own key: another key may have a save in flight (its switch already shows the
  // new position) or a later answer of its own. `clock` orders sends and answers; `sent` is the
  // latest send per key, `inFlight` counts unanswered saves per key, `answered` is when a key's
  // own save last came back.
  const track = useRef({
    clock: 0,
    sent: new Map<K, number>(),
    inFlight: new Map<K, number>(),
    answered: new Map<K, number>(),
  })

  /** Moves one switch, saves it and draws the answer; a failure puts only that switch back. */
  const flipOne = useCallback(
    async (key: K, next: boolean, back: boolean) => {
      const t = track.current
      const at = ++t.clock
      t.sent.set(key, at)
      t.inFlight.set(key, (t.inFlight.get(key) ?? 0) + 1)
      const settle = () => {
        t.inFlight.set(key, (t.inFlight.get(key) ?? 1) - 1)
        t.answered.set(key, ++t.clock)
      }
      setValue((v) => (v ? { ...v, [key]: next } : v))
      let res: T
      try {
        res = await save(key, next)
      } catch (err) {
        settle()
        // A later flip of the same switch owns its position now.
        if (t.sent.get(key) === at) setValue((v) => (v ? { ...v, [key]: back } : v))
        throw err
      }
      settle()
      setValue((v) => {
        if (!v) return res
        const merged = { ...res } as Record<string, unknown>
        for (const k of t.sent.keys()) {
          const mine = k === key
          const stale = mine
            ? t.sent.get(k) !== at
            : (t.inFlight.get(k) ?? 0) > 0 || (t.answered.get(k) ?? 0) > at
          if (stale) merged[k] = v[k]
        }
        return merged as T
      })
    },
    [save, setValue],
  )

  return useCallback(
    async ({
      key,
      next,
      label,
      done,
    }: {
      key: K
      next: boolean
      label: string
      /** The toast after a save: what is now true. */
      done: string
    }) => {
      const before = current.current
      if (!before) return
      try {
        await flipOne(key, next, before[key] as boolean)
      } catch (err) {
        const why = err instanceof Error ? err.message : String(err)
        failureToast(`Couldn’t change ${label}: ${why}. Nothing changed.`)
        return
      }
      undoAfterToast({
        text: done,
        undo: () => flipOne(key, !next, next),
        undoFailed: `Couldn’t undo ${label}. Flip it again here.`,
      })
    },
    [flipOne],
  )
}
