import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { requestEasSync } from '~/helpers/easSync'
import {
  cancelFeedRun,
  checkFeedPipeline,
  fetchFeedPipeline,
  fetchFeedRuns,
  retryFeedRun,
  type FeedItemRunResponse,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import { useRevokedSeeds } from '~/hooks/useRevokedSeeds'

/** Beat polls every ten minutes; the page re-reads Runs this often while on. */
const RUNS_REFRESH_MS = 15_000

/**
 * The pipeline's Runs: the list, the 15 s refresh while on, Check now, Try again, which sealed
 * runs are new, and which were unpublished. The refresh and Check now write the pipeline too.
 */
export function usePipelineRuns({
  pipeline,
  setPipeline,
  token,
  status: { setStatusNote, withSession },
}: {
  pipeline: FeedPipelineResponse | null
  setPipeline: Dispatch<SetStateAction<FeedPipelineResponse | null>>
  token: string | null
  status: Pick<FeedMapStatus, 'setStatusNote' | 'withSession'>
}) {
  const [checking, setChecking] = useState(false)
  const [retryingRunId, setRetryingRunId] = useState<number | null>(null)
  const [cancellingRunId, setCancellingRunId] = useState<number | null>(null)
  const [runs, setRuns] = useState<FeedItemRunResponse[]>([])
  const revokedRuns = useRevokedSeeds(
    runs.flatMap((run) => (run.status === 'sealed' && run.seedUid ? [run.seedUid] : [])),
  )

  // Sealed runs this pipeline has shown. A run that seals later is new: it is a post the local
  // DB hasn't seen, so sync now and Posts already has it (the push; Posts' pull on view is still
  // the guarantee), and its View page link fades in (77). The set starts again for each
  // pipeline. Runs that arrive with the first read after a pipeline loads can cost one redundant
  // sync, which is cheap; they don't fade, since `settled` waits for a list that has runs.
  const sealedSeenRef = useRef<{ pipelineId: number; ids: Set<number>; settled: boolean } | null>(
    null,
  )
  const pipelineId = pipeline?.id
  useEffect(() => {
    if (!pipelineId) return
    const sealed = runs.filter((r) => r.status === 'sealed' && r.seedUid).map((r) => r.id)
    const seen = sealedSeenRef.current
    if (!seen || seen.pipelineId !== pipelineId) {
      sealedSeenRef.current = { pipelineId, ids: new Set(sealed), settled: runs.length > 0 }
      return
    }
    const fresh = sealed.filter((id) => !seen.ids.has(id))
    for (const id of fresh) seen.ids.add(id)
    if (runs.length > 0) seen.settled = true
    if (fresh.length > 0) void requestEasSync()
  }, [pipelineId, runs])
  /** A sealed run that wasn't in the list when it first loaded: its link fades in. */
  const runArrived = (runId: number) => {
    const seen = sealedSeenRef.current
    return seen != null && seen.pipelineId === pipelineId && seen.settled && !seen.ids.has(runId)
  }

  // While on, re-read the pipeline and Runs so a poll shows up without a reload.
  useEffect(() => {
    const pipelineId = pipeline?.id
    if (!pipeline?.enabled || !pipelineId || !token) return
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void Promise.all([fetchFeedPipeline(token, pipelineId), fetchFeedRuns(token, pipelineId)])
        .then(([fresh, runList]) => {
          if (fresh) setPipeline(fresh)
          setRuns(runList)
        })
        .catch((err) => console.warn('Refreshing runs failed', err))
    }, RUNS_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [pipeline?.enabled, pipeline?.id, setPipeline, token])

  const handleCheckNow = useCallback(async () => {
    if (!pipeline?.id) return
    const pipelineId = pipeline.id
    await withSession('Sign in to billing to check the feed.', async (token) => {
      const result = await checkFeedPipeline(token, pipelineId)
      if (result.kind === 'checked') {
        setPipeline(result.pipeline)
        setRuns(await fetchFeedRuns(token, pipelineId))
        setStatusNote(
          result.created === 0
            ? 'Check now found no new items.'
            : `Check now found ${result.created} new item${result.created === 1 ? '' : 's'}.`,
        )
      } else {
        // A scheduled poll got there first; re-read so the wait shows.
        const fresh = await fetchFeedPipeline(token, pipelineId)
        if (fresh) setPipeline(fresh)
      }
    }, setChecking)
  }, [pipeline?.id, setPipeline, setStatusNote, withSession])

  /** Try again without a session or an error line of its own: the Re-publish tab has both. */
  const retryRun = useCallback(
    async (token: string, runId: number) => {
      if (!pipelineId) return
      const updated = await retryFeedRun(token, pipelineId, runId)
      setRuns((prev) => prev.map((run) => (run.id === updated.id ? updated : run)))
    },
    [pipelineId],
  )

  const handleRetryRun = useCallback(
    async (runId: number) => {
      if (!pipelineId) return
      await withSession(
        'Sign in to billing to try again.',
        (token) => retryRun(token, runId),
        (on) => setRetryingRunId(on ? runId : null),
      )
    },
    [pipelineId, retryRun, withSession],
  )

  /** Cancel (0248): a queued run leaves the queue before it starts and goes back to Held. */
  const handleCancelRun = useCallback(
    async (runId: number) => {
      if (!pipeline?.id) return
      const pipelineId = pipeline.id
      await withSession(
        'Sign in to billing to cancel.',
        async (token) => {
          const updated = await cancelFeedRun(token, pipelineId, runId)
          setRuns((prev) => prev.map((run) => (run.id === updated.id ? updated : run)))
        },
        (on) => setCancellingRunId(on ? runId : null),
      )
    },
    [pipeline?.id, withSession],
  )

  return {
    runs,
    setRuns,
    revokedRuns,
    runArrived,
    checking,
    retryingRunId,
    handleCheckNow,
    retryRun,
    handleRetryRun,
    cancellingRunId,
    handleCancelRun,
  }
}
