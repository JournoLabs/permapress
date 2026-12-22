import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { StepRow } from 'durable-runs'
import { useRuns } from 'durable-runs/react'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { PUBLISH_RUN_STEPS } from '~/components/PublishProcess/publishRunSteps'
import type { IdentityRow } from '~/hooks/useOwnedIdentityRows'
import {
  fetchFeedRuns,
  testFeedPipeline,
  type FeedItemRunResponse,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import {
  confirmCopy,
  identitiesFromLookup,
  listUnsealedRecords,
  recordsRunLabel,
  rowForRecord,
  savedStatusNote,
  type FeedMapConfirmCopy,
  type FeedMapConfirmRun,
  type FeedMapPersistIntent,
  type FeedMapPublishRecord,
} from '~/helpers/feedMapFirstPublish'
import type { UnassignedAuthor } from '~/helpers/unassignedAuthor'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import { composeSamplePreview, type SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import {
  composeFeedMapTestPlan,
  itemXmlFromFeed,
  type FeedMapTestPlan,
} from '~/helpers/feedMapTestPlan'
import type { PublishWhen } from '~/helpers/feedMapWhen'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import { errorMessage, type FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'
import { useRecordPublishStep } from '~/hooks/useRecordPublishStep'
import {
  closeProgress,
  confirmRunOf,
  FEED_MAP_CLOSE_KIND,
  type FeedMapCloseInput,
  type FeedMapCloseOutput,
} from '~/services/feedMapClose/feedMapCloseRun'
import { runs } from '~/services/runs/appRuns'

type Publication = Pick<
  ReturnType<typeof usePublicationChoice>,
  | 'publicationSeedUid'
  | 'publicationLocalId'
  | 'setPublicationSeedUid'
  | 'selectedPublication'
  | 'publicationRows'
  | 'displayName'
  | 'nameForWrite'
  | 'named'
>

/**
 * Save, Turn on and Run test (0122, 0123, 0150): the confirm for draft records, the close run that
 * publishes them and writes the pipeline, and the publish chip. Run test reads the sample, the map
 * and the pipeline and writes Runs and the guest. `onSaved` is the page's: it clears the local draft and moves
 * the URL to the saved pipeline.
 */
export function useFeedMapPersist({
  ensureSession,
  status: { setBusy, setRunLive, setError, setStatusNote },
  sample: { feedUrl, sources, feedItems, feedXml, sampleIndex },
  map: { mappings, publishWhen, unassignedAuthor, setUnassignedAuthor, replaceMappings },
  publication: {
    publicationSeedUid,
    publicationLocalId,
    setPublicationSeedUid,
    selectedPublication,
    publicationRows,
    displayName: publicationName,
    nameForWrite: publicationNameForWrite,
    named: publicationNamed,
  },
  identityRows,
  pipeline: { pipeline, setPipeline, refreshAutomation },
  setRuns,
  openTestPlan,
  supportToken,
  draftId,
  walletLower,
  onSaved,
}: {
  ensureSession: () => Promise<string | null>
  status: Pick<FeedMapStatus, 'setBusy' | 'setRunLive' | 'setError' | 'setStatusNote'>
  sample: {
    feedUrl: string
    sources: SourceNode[]
    feedItems: SourceNode[][]
    feedXml: string
    sampleIndex: number
  }
  map: {
    mappings: FieldMapping[]
    publishWhen: PublishWhen
    unassignedAuthor: UnassignedAuthor
    setUnassignedAuthor: (next: UnassignedAuthor) => void
    replaceMappings: (next: FieldMapping[]) => void
  }
  publication: Publication
  identityRows: IdentityRow[]
  pipeline: {
    pipeline: FeedPipelineResponse | null
    setPipeline: (next: FeedPipelineResponse | null) => void
    refreshAutomation: (token: string) => unknown
  }
  setRuns: (next: FeedItemRunResponse[] | ((prev: FeedItemRunResponse[]) => FeedItemRunResponse[])) => void
  openTestPlan: (model: SamplePreviewModel, plan: FeedMapTestPlan) => void
  supportToken: string | null
  /** Names the create, so Try again or a reload after a lost response makes no second pipeline. */
  draftId: string
  walletLower: string
  onSaved: (savedId: number | undefined, previousId: number | undefined) => void
}) {
  // A Re-publish's pipeline on a site with no feed: its map saves without one, and stays off (plan 4).
  const feedless = Boolean(pipeline && !pipeline.feedUrl)
  const [confirmIntent, setConfirmIntent] = useState<FeedMapPersistIntent | null>(null)
  const [confirmCopyState, setConfirmCopyState] = useState<FeedMapConfirmCopy | null>(null)
  // A press that couldn't start a run: no session, so nothing is journaled.
  const [notStarted, setNotStarted] = useState<FeedMapConfirmRun | null>(null)
  const [runHidden, setRunHidden] = useState(false)

  // The run lives above the routes, so this page may be its second reader: after a reload, or after
  // leaving and coming back. A create's subject is the draft; a saved feed's is its id.
  // A run keeps the subject it began under, since a create changes both.
  const [startedSubject, setStartedSubject] = useState<string | null>(null)
  const subject = startedSubject ?? (pipeline?.id ? `feed-map:${pipeline.id}` : `feed-map:draft:${draftId}`)
  const [latestRun] = useRuns(runs, { kind: FEED_MAP_CLOSE_KIND, subject })
  const closeRun = latestRun && !latestRun.dismissedAt ? latestRun : undefined
  const closeRunId = closeRun?.id
  const closeRunUpdated = closeRun?.updatedAt
  const closeLive = closeRun?.status === 'pending' || closeRun?.status === 'running' || closeRun?.status === 'waiting'
  const closeInput = closeRun?.input as unknown as FeedMapCloseInput | undefined
  const persistWorking = closeLive ? (closeInput?.intent ?? null) : null

  const [closeSteps, setCloseSteps] = useState<StepRow[]>([])
  useEffect(() => {
    if (!closeRunId) {
      setCloseSteps([])
      return
    }
    let current = true
    void runs.get(closeRunId).then((found) => {
      if (current) setCloseSteps(found?.steps ?? [])
    })
    return () => {
      current = false
    }
  }, [closeRunId, closeRunUpdated])

  useEffect(() => {
    setRunLive('close', Boolean(closeLive))
  }, [closeLive, setRunLive])

  // A page that finds a run it didn't start shows it from what the run kept. A live one stays
  // hidden: the chip says where it is, and no dialog opens over whatever the author came to do.
  useEffect(() => {
    if (!closeInput?.confirm) return
    setConfirmIntent(closeInput.intent)
    setConfirmCopyState(closeInput.confirm)
  }, [closeRunId]) // eslint-disable-line react-hooks/exhaustive-deps

  const clearConfirm = useCallback(() => {
    setConfirmIntent(null)
    setConfirmCopyState(null)
    setNotStarted(null)
    setRunHidden(false)
    setStartedSubject(null)
    if (!closeRunId) return
    void (closeRun?.status === 'waiting' ? runs.abandon(closeRunId) : Promise.resolve()).then(() =>
      runs.dismiss(closeRunId),
    )
  }, [closeRun?.status, closeRunId])

  // What only a page can do once the run has ended. Once per run, whichever page finds it.
  const appliedRef = useRef<string | null>(null)
  const closeStatus = closeRun?.status
  useEffect(() => {
    if (closeStatus !== 'completed' || !closeRunId || appliedRef.current === closeRunId) return
    appliedRef.current = closeRunId
    const output = closeRun?.output as unknown as FeedMapCloseOutput
    const shown = Boolean(closeInput?.confirm) && !runHidden
    setPublicationSeedUid(output.publicationSeedUid)
    if (output.unassignedAuthor && output.unassignedAuthor.ref !== unassignedAuthor.ref) {
      setUnassignedAuthor(output.unassignedAuthor)
    }
    replaceMappings(output.mappingDocument.mappings)
    // The write returns the pipeline as the GET does (pipeline_to_dict), so no re-read.
    const previousId = pipeline?.id
    const savedId = output.pipelineId ?? previousId
    setPipeline(output.saved)
    // When on, pipelineOnFact is the status line; a note would repeat it.
    setStatusNote(output.enabled ? null : savedStatusNote({ published: output.published }))
    const fetchRuns = async () => {
      if (!output.enabled || !savedId) return
      const token = await ensureSession()
      if (!token) return
      void refreshAutomation(token)
      setRuns(await fetchFeedRuns(token, savedId))
    }
    void fetchRuns()
      .catch((err) => console.warn('Couldn’t read the runs of a saved feed', err))
      .finally(() => {
        onSaved(savedId, previousId)
        if (!shown) clearConfirm()
      })
  }, [closeStatus, closeRunId]) // eslint-disable-line react-hooks/exhaustive-deps

  const runProgress = closeLive && closeRun ? closeProgress(closeRun) : null
  // The confirm's live step (0242).
  const { label: publishChipStep, index: publishStepIndex } = useRecordPublishStep(
    (closeRun && closeProgress(closeRun)?.record.seedLocalId) || undefined,
    Boolean(runProgress),
  )

  const confirmRun: FeedMapConfirmRun | null = closeRun
    ? confirmRunOf({
        run: closeRun,
        steps: closeSteps,
        hidden: closeLive ? runHidden || !confirmIntent : runHidden,
        publishStepIndex,
        closingStepIndex: PUBLISH_RUN_STEPS.length,
      })
    : notStarted

  // The chip beside the verbs: a record publishing, else the verb at work.
  const publishChipLabel = runProgress
    ? recordsRunLabel(runProgress, publishChipStep)
    : confirmRun?.waitingOn
      ? confirmRun.waitingOn
      : persistWorking
        ? persistWorking === 'turnOn'
          ? 'Turning on…'
          : 'Saving…'
        : null

  /**
   * `shown` when the confirm is open: it then shows the run and its result, and a failure stays
   * in it rather than the page's error line (0242).
   */
  const finishPersist = useCallback(
    async (intent: FeedMapPersistIntent, records: FeedMapPublishRecord[], shown = false) => {
      const typedUrl = feedUrl.trim()
      if (!typedUrl && !(feedless && intent === 'save')) {
        setError('Enter an RSS feed URL.')
        return
      }
      const signIn =
        intent === 'turnOn'
          ? 'Sign in to billing to turn this on.'
          : 'Sign in to billing to save a feed map.'
      setRunHidden(false)
      setNotStarted(null)
      const token = await ensureSession()
      if (!token) {
        // No session: say so in the dialog, not under the map.
        if (!shown) {
          setError(signIn)
          return
        }
        setError(null)
        setNotStarted({
          state: 'failed',
          progress: null,
          published: [],
          closingStep: intent === 'turnOn' ? 'Turning on' : 'Saving the feed',
          closing: false,
          closingFailure: intent === 'turnOn' ? 'Couldn’t turn on' : 'Couldn’t save the feed',
          failedStep: 0,
          error: signIn,
          hidden: false,
        })
        return
      }
      setError(null)
      const input: FeedMapCloseInput = {
        intent,
        records,
        mappings,
        publicationSeedUid,
        publicationNamed,
        publicationName: publicationNameForWrite,
        unassignedAuthor,
        publishWhen,
        feedUrl: typedUrl,
        pipelineId: pipeline?.id ?? null,
        draftId,
        walletLower,
        support: Boolean(supportToken),
        confirm: shown ? confirmCopyState : null,
      }
      setStartedSubject(subject)
      try {
        await runs.start(FEED_MAP_CLOSE_KIND, input, {
          dedupeKey: subject,
          subjects: [subject, ...records.map((record) => record.seedLocalId)],
        })
      } catch (err) {
        console.warn('Saving the feed map didn’t start', err)
        setError('Couldn’t start saving this feed map.')
      }
    },
    [
      confirmCopyState,
      draftId,
      ensureSession,
      feedless,
      feedUrl,
      mappings,
      pipeline?.id,
      publicationNamed,
      publicationNameForWrite,
      publicationSeedUid,
      publishWhen,
      setError,
      subject,
      supportToken,
      unassignedAuthor,
      walletLower,
    ],
  )

  const handleRunTest = useCallback(async () => {
    setError(null)
    setStatusNote(null)
    if (mappings.length === 0) {
      setError('Map at least one field before running a test.')
      return
    }
    if (sources.length === 0) {
      setError('Load a sample item before running a test.')
      return
    }
    setBusy(true)
    try {
      const token = await ensureSession()
      let serverRun: FeedItemRunResponse | null = null
      let localOnly = true
      // The dry run holds an item that lacks a required field or an assigned author (0232).
      let held: string | null = null
      if (token && pipeline?.id) {
        try {
          const remote = await testFeedPipeline(token, pipeline.id, {
            itemIndex: sampleIndex,
            feedUrl: feedUrl.trim() || undefined,
          })
          if (remote?.skipped) {
            localOnly = false
          } else if (remote?.run) {
            serverRun = remote.run
            localOnly = false
            if (remote.run.status === 'held') held = remote.run.error ?? ''
          }
        } catch (err) {
          console.warn('testFeedPipeline failed; using local composition', err)
        }
      }

      const model = composeSamplePreview(sources, mappings, POST_FEED_MAP_TARGETS)
      const plan = composeFeedMapTestPlan({
        sources,
        mappings,
        sampleXml: itemXmlFromFeed(feedXml, sampleIndex),
        publishWhen,
        preview: model,
        held,
      })
      openTestPlan(model, plan)

      const title = sampleItemTitle(feedItems[sampleIndex] ?? sources)
      const testedAt = new Date().toISOString()
      if (!plan.skipped) {
        const localRun: FeedItemRunResponse = serverRun ?? {
          id: -Date.now(),
          itemKey: `test-${sampleIndex}`,
          itemTitle: title,
          status: 'Tested',
          error: null,
          seedUid: null,
          createdAt: testedAt,
        }
        setRuns((prev) => [localRun, ...prev.filter((r) => r.id !== localRun.id)])
      }
      setStatusNote(
        plan.skipped
          ? `Last test · ${title} · would skip.`
          : plan.held
            ? `Last test · ${title} · would hold.`
            : localOnly
            ? `Last test · ${title} · not published (composed locally).`
            : `Last test · ${title} · not published.`,
      )
      if (token && pipeline?.id && !localOnly) {
        const runList = await fetchFeedRuns(token, pipeline.id)
        setRuns(runList)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }, [
    ensureSession,
    feedItems,
    feedXml,
    mappings,
    openTestPlan,
    pipeline,
    publishWhen,
    feedUrl,
    sampleIndex,
    setBusy,
    setError,
    setRuns,
    setStatusNote,
    sources,
  ])

  const unsealedRecords = useMemo(() => {
    return listUnsealedRecords({
      publication: {
        name: publicationName,
        seedLocalId: publicationLocalId || selectedPublication?.seedLocalId,
        seedUid: publicationSeedUid || selectedPublication?.seedUid,
      },
      identities: [
        ...identitiesFromLookup(mappings, identityRows),
        // The identity a name nobody assigned publishes as may be a draft too (0184).
        ...(unassignedAuthor.mode === 'as_identity' && unassignedAuthor.ref
          ? identityRows.filter(
              (row) => row.seedLocalId === unassignedAuthor.ref && !row.seedUid,
            )
          : []),
      ],
    })
  }, [
    identityRows,
    mappings,
    publicationLocalId,
    publicationName,
    publicationSeedUid,
    selectedPublication,
    unassignedAuthor,
  ])

  const confirmEstimateItems = useMemo(() => {
    const records = confirmCopyState?.records ?? unsealedRecords
    const rows = { publications: publicationRows, identities: identityRows }
    return records.map((record) => rowForRecord(record, rows) ?? null)
  }, [confirmCopyState?.records, identityRows, publicationRows, unsealedRecords])

  /** `unassignedFact` is the 0184 sentence the confirm repeats (useFeedAuthors). */
  const requestPersist = useCallback(
    (intent: FeedMapPersistIntent, unassignedFact: string | null) => {
      setError(null)
      setStatusNote(null)
      if (!feedUrl.trim() && !(feedless && intent === 'save')) {
        setError('Enter an RSS feed URL.')
        return
      }
      const copy = confirmCopy({
        records: unsealedRecords,
        intent,
        publicationName: publicationName || undefined,
        unassignedFact,
      })
      if (!copy.needsConfirm) {
        void finishPersist(intent, unsealedRecords)
        return
      }
      setNotStarted(null)
      setConfirmIntent(intent)
      setConfirmCopyState(copy)
    },
    [
      feedless,
      feedUrl,
      finishPersist,
      publicationName,
      setError,
      setStatusNote,
      unsealedRecords,
    ],
  )

  const hideConfirm = useCallback(() => setRunHidden(true), [])

  /** Try again from the record that failed; those already published keep their uids. */
  const retryConfirm = useCallback(() => {
    setRunHidden(false)
    if (closeRunId) void runs.retry(closeRunId)
    else if (confirmIntent) void finishPersist(confirmIntent, confirmCopyState?.records ?? unsealedRecords, true)
  }, [closeRunId, confirmCopyState?.records, confirmIntent, finishPersist, unsealedRecords])

  return {
    publishChipLabel,
    persistWorking,
    confirmIntent,
    confirmCopyState,
    confirmEstimateItems,
    confirmRun,
    publishStepIndex,
    cancelConfirm: clearConfirm,
    hideConfirm,
    retryConfirm,
    unsealedRecords,
    finishPersist,
    requestPersist,
    handleRunTest,
  }
}
