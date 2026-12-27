import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchAutomationGrant,
  fetchFeedPipeline,
  upsertFeedPipeline,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import { enrollAutomation } from '~/helpers/enrollAutomation'
import { PAUSED_FACT } from '~/helpers/feedPipelineFacts'
import { parsePublishWhen } from '~/helpers/feedMapWhen'
import { useDisconnectAutomation } from '~/hooks/useDisconnectAutomation'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'

/**
 * The saved pipeline and the account's publish automation: whether it is on, enrolling it for
 * Turn on, Pause, and Disconnect. `loadPipeline` stays in the page; it resets every section.
 */
export function usePipeline({
  supportToken,
  supportGrantActive,
  status: { setError, setStatusNote, withSession },
}: {
  /** Support mode (0219): the owner's grant is read from the session, never enrolled. */
  supportToken: string | null
  supportGrantActive: boolean | undefined
  status: Pick<FeedMapStatus, 'setError' | 'setStatusNote' | 'withSession'>
}) {
  const [pipeline, setPipeline] = useState<FeedPipelineResponse | null>(null)
  const pipelineRef = useRef(pipeline)
  pipelineRef.current = pipeline
  const [automationActive, setAutomationActive] = useState(false)

  const refreshAutomation = useCallback(
    async (token: string) => {
      // Support reads the owner's grant from its session; the grant endpoints are the owner's.
      if (supportToken) {
        setAutomationActive(Boolean(supportGrantActive))
        return
      }
      const grant = await fetchAutomationGrant(token)
      setAutomationActive(grant.status === 'active' && !grant.needsEnroll)
    },
    [supportToken, supportGrantActive],
  )
  useEffect(() => {
    if (supportToken) setAutomationActive(Boolean(supportGrantActive))
  }, [supportToken, supportGrantActive])

  const ensureAutomationEnrolled = useCallback(
    async (token: string) => {
      const enrolled = await enrollAutomation(token, setStatusNote)
      setAutomationActive(true)
      return enrolled
    },
    [setStatusNote],
  )

  const disconnectAutomation = useDisconnectAutomation({ setError, setStatusNote, withSession })
  const handleDisconnectAutomation = useCallback(async () => {
    await disconnectAutomation(async (token) => {
      setAutomationActive(false)
      if (pipeline?.id) {
        const existing = await fetchFeedPipeline(token, pipeline.id)
        setPipeline(existing)
      }
      setStatusNote('Publish automation disconnected. Auto-publish is paused for this wallet.')
    })
  }, [disconnectAutomation, pipeline, setStatusNote])

  /**
   * Sends what is saved. The publication and its name are left out, so the server keeps its own
   * pair: the page's may be a choice not saved yet.
   */
  const handlePausePipeline = useCallback(async () => {
    if (!pipeline?.id) return
    await withSession('Sign in to billing to pause the pipeline.', async (token) => {
      // PUT replaces the pipeline. Pausing sends When too, or an older API clears it.
      const saved = await upsertFeedPipeline(token, pipeline.id, {
        feedUrl: pipeline.feedUrl ?? '',
        mappingDocument: pipeline.mappingDocument,
        publishWhen: parsePublishWhen(pipeline.publishWhen),
        enabled: false,
      })
      setPipeline(saved)
      setStatusNote(PAUSED_FACT)
    })
  }, [pipeline, setStatusNote, withSession])

  return {
    pipeline,
    setPipeline,
    pipelineRef,
    automationActive,
    refreshAutomation,
    ensureAutomationEnrolled,
    handleDisconnectAutomation,
    handlePausePipeline,
  }
}
