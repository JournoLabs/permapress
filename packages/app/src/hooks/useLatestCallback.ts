import { useCallback, useRef } from 'react'

/**
 * A function whose identity never changes and that calls the latest `fn`. For a callback one hook
 * needs before the hook that defines it has run, and for a callback that must not change the
 * identity of the callbacks it is used in. Don't call it during render.
 */
export function useLatestCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn)
  ref.current = fn
  return useCallback((...args: A) => ref.current(...args), [])
}
