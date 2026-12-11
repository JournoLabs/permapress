/**
 * A signal that aborts after `ms`, or when `outer` aborts. Call `dispose` when the work ends: it
 * clears the timer and detaches from `outer`. (`AbortSignal.any` is newer than the SDK's browser
 * floor, Chrome 102 and Firefox 114.)
 */
export function withTimeoutSignal(
  outer: AbortSignal | undefined,
  ms: number,
): { signal: AbortSignal; dispose: () => void } {
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  if (outer?.aborted) controller.abort()
  else outer?.addEventListener('abort', onAbort)
  const timer = setTimeout(onAbort, ms)
  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timer)
      outer?.removeEventListener('abort', onAbort)
    },
  }
}
