/**
 * One read per key at a time, shared by everyone asking. Requests that arrive before the read
 * begins (within `coalesceMs` of the first) share it. Requests that arrive while it runs share one
 * more read after it, since what it reads may have changed after it began.
 */
export function createSharedLoads<T>(coalesceMs: number) {
  type Entry = { promise: Promise<T>; started: boolean; again: Promise<T> | null }
  const loads = new Map<string, Entry>()

  return function load(key: string, read: () => Promise<T>): Promise<T> {
    const current = loads.get(key)
    if (current && !current.started) return current.promise
    if (current) {
      current.again ??= current.promise.then(
        () => load(key, read),
        () => load(key, read),
      )
      return current.again
    }
    const entry: Entry = { promise: Promise.resolve(null as never), started: false, again: null }
    entry.promise = new Promise<void>((resolve) => setTimeout(resolve, coalesceMs))
      .then(() => {
        entry.started = true
        return read()
      })
      .finally(() => {
        if (loads.get(key) === entry) loads.delete(key)
      })
    loads.set(key, entry)
    return entry.promise
  }
}
