import { useCallback, useEffect, useState } from 'react'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'

export type FeedMapStatus = ReturnType<typeof useFeedMapStatus>

export function errorMessage(err: unknown): string {
  return formatPublishFailureMessage(err)
}

/** A durable run that keeps the feed map busy while it is live. */
export type FeedMapLiveRun = 'close' | 'authors'

/**
 * The feed map's shared status: `busy`, the error line and the status note. Every section writes
 * them. `busy` is derived: a handler's own flag (`setBusy`) or any live run (`setRunLive`), so a
 * handler finishing can't clear it while a run is still live, nor a run ending clear a handler's. `withSession` is the shape most handlers share: get a session or say why not, set a
 * working flag (`busy` unless told otherwise), clear the error, run, and put a throw in the
 * error line. It returns `fn`'s result, or undefined when there was no session or it threw.
 */
export function useFeedMapStatus({
  ensureSession,
  noteSupportRefusal,
}: {
  ensureSession: () => Promise<string | null>
  /** Support mode: true when the error was a refusal, which the page says in its own line. */
  noteSupportRefusal: ((err: Error) => boolean) | null
}) {
  const [opBusy, setBusy] = useState(false)
  const [liveRuns, setLiveRuns] = useState<Partial<Record<FeedMapLiveRun, boolean>>>({})
  const busy = opBusy || Object.values(liveRuns).some(Boolean)
  const setRunLive = useCallback((run: FeedMapLiveRun, live: boolean) => {
    setLiveRuns((prev) => (Boolean(prev[run]) === live ? prev : { ...prev, [run]: live }))
  }, [])
  const [error, setError] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)

  // A refusal makes the page read-only and says so in its own line, not as an error.
  useEffect(() => {
    if (error && noteSupportRefusal?.(new Error(error))) setError(null)
  }, [error, noteSupportRefusal])

  const withSession = useCallback(
    async <T>(
      signInMessage: string,
      fn: (token: string) => Promise<T>,
      flag: (on: boolean) => void = setBusy,
    ): Promise<T | undefined> => {
      const token = await ensureSession()
      if (!token) {
        setError(signInMessage)
        return undefined
      }
      flag(true)
      setError(null)
      try {
        return await fn(token)
      } catch (err) {
        setError(errorMessage(err))
        return undefined
      } finally {
        flag(false)
      }
    },
    [ensureSession],
  )

  return { busy, setBusy, setRunLive, error, setError, statusNote, setStatusNote, withSession }
}
