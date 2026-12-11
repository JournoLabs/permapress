/**
 * Shim for Node's timers module in browser/Electron renderer.
 * `rss-parser` → `xml2js` imports `setImmediate` from `timers`; Vite externalizes
 * that module and warns on every property access in the browser.
 *
 * Rolldown requires local bindings for `export { name }` — free globals are rejected
 * with PARSE_ERROR ("Export 'setInterval' is not defined"). Bind from globalThis.
 */

type ImmediateHandle = ReturnType<typeof globalThis.setTimeout>

export const setTimeout = globalThis.setTimeout.bind(globalThis) as typeof globalThis.setTimeout
export const clearTimeout = globalThis.clearTimeout.bind(globalThis) as typeof globalThis.clearTimeout
export const setInterval = globalThis.setInterval.bind(globalThis) as typeof globalThis.setInterval
export const clearInterval = globalThis.clearInterval.bind(globalThis) as typeof globalThis.clearInterval

export function setImmediate(callback: (...args: unknown[]) => void, ...args: unknown[]): ImmediateHandle {
  const g = globalThis as typeof globalThis & {
    setImmediate?: typeof setImmediate
  }
  if (typeof g.setImmediate === 'function' && g.setImmediate !== setImmediate) {
    return g.setImmediate(callback, ...args) as unknown as ImmediateHandle
  }
  return setTimeout(callback, 0, ...args)
}

export function clearImmediate(handle: ImmediateHandle): void {
  const g = globalThis as typeof globalThis & {
    clearImmediate?: (h: ImmediateHandle) => void
  }
  if (typeof g.clearImmediate === 'function' && g.clearImmediate !== clearImmediate) {
    g.clearImmediate(handle)
    return
  }
  clearTimeout(handle)
}

const timersBrowser = {
  setImmediate,
  clearImmediate,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
}

export default timersBrowser
