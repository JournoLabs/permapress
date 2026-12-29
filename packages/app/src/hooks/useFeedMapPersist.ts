import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isLive, type StepRow } from 'durable-runs'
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
import { isRunWorking } from '~/helpers/runKinds'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import { composeSamplePreview, type SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import {
  composeFeedMapTestPlan,
  itemXmlFromFeed,
  type FeedMapTestPlan,
} from '~/helpers/feedMapTestPlan'
import type { PublishWhen } from '~/helpers/feedMapWhen'
import { testAnswer } from '~/helpers/testAnswer'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import { errorMessage, type FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'
import { useRecordPublishStep } from '~/hooks/useRecordPublishStep'
import {
  closeInputOf,
  closeOutputOf,
  confirmRunOf,
  FEED_MAP_CLOSE_KIND,
  type FeedMapCloseInput,
} from '~/services/feedMapClose/feedMapCloseRun'
import { closeProgress } from '~/services/feedMapClose/feedMapRunShared'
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
  sample: { feedUrl, sources, feedItems, feedXml, sampleIndex, keepMapFor },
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
    keepMapFor: (url: string) => void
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
  // An ended run this page is done with. Its dismissal lands later, so the page keeps its own note.
  const [putAwayId, setPutAwayId] = useState<string | null>(null)
  const closeRun = latestRun && !latestRun.dismissedAt && latestRun.id !== putAwayId ? latestRun : undefined
  const closeRunId = closeRun?.id
  const closeRunUpdated = closeRun?.updatedAt
  const closeLive = closeRun !== undefined && isLive(closeRun.status)
  const closeInput = closeRun && closeInputOf(closeRun)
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
    if (closeRun?.status !== 'pending' && closeRun?.status !== 'running') setPutAwayId(closeRunId)
    void (closeRun?.status === 'waiting' ? runs.abandon(closeRunId) : Promise.resolve()).then(() =>
      runs.dismiss(closeRunId),
    )
  }, [closeRun?.status, closeRunId])

  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // What only a page can do once the run has ended. Once per run, whichever page finds it.
  const appliedRef = useRef<string | null>(null)
  const closeStatus = closeRun?.status
  useEffect(() => {
    if (closeStatus !== 'completed' || !closeRun || !closeRunId || appliedRef.current === closeRunId) return
    appliedRef.current = closeRunId
    const output = closeOutputOf(closeRun)!
    const shown = Boolean(closeInput?.confirm) && !runHidden
    setPublicationSeedUid(output.publicationSeedUid)
    if (output.unassignedAuthor && output.unassignedAuthor.ref !== unassignedAuthor.ref) {
      setUnassignedAuthor(output.unassignedAuthor)
    }
    replaceMappings(output.mappingDocument.mappings)
    keepMapFor(output.saved.feedUrl ?? '')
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
        // The author may have opened another map since; the run cleared the draft itself.
        if (mounted.current) onSaved(savedId, previousId)
        if (!shown) clearConfirm()
      })
  }, [closeStatus, closeRunId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Not while it waits: the chip then says what for, or the verb.
  const runProgress = closeRun && isRunWorking(closeRun.status) ? closeProgress(closeRun) : null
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

  // A Save or Turn on with nothing to publish has no confirm to fail in, so the page's error line
  // says why, whichever page finds it. A run with a confirm keeps its failure there (0242).
  const failure = confirmRun?.state === 'failed' ? confirmRun.error : undefined
  useEffect(() => {
    if (!closeRunId || closeLive || closeStatus === 'completed' || closeInput?.confirm) return
    setError(errorMessage(new Error(failure)))
    clearConfirm()
  }, [closeStatus, closeRunId]) // eslint-disable-line react-hooks/exhaustive-deps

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
        // An unnamed publication must not keep the last one's name (0222).
        publicationName:
          publicationNameForWrite ??
          (pipeline && pipeline.publicationSeedUid !== publicationSeedUid ? null : undefined),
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
      pipeline,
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
    // Run test reads the saved pipeline and waits for Save (0150).
    if (!pipeline?.id) return
    setBusy(true)
    try {
      const token = await ensureSession()
      if (!token) {
        setError('Sign in to billing to run a test.')
        return
      }
      const remote = await testFeedPipeline(token, pipeline.id, {
        itemIndex: sampleIndex,
        feedUrl: feedUrl.trim() || undefined,
      })
      const model = composeSamplePreview(sources, mappings, POST_FEED_MAP_TARGETS)
      const plan = composeFeedMapTestPlan({
        sources,
        mappings,
        sampleXml: itemXmlFromFeed(feedXml, sampleIndex),
        publishWhen,
        preview: model,
        answer: testAnswer(remote),
        newStandIns: remote.run?.newStandIns,
      })
      openTestPlan(model, plan)

      const title = sampleItemTitle(feedItems[sampleIndex] ?? sources)
      const said = plan.skipped ? 'would skip' : plan.held ? 'would hold' : plan.failed ? 'would fail' : 'not published'
      setStatusNote(`Last test · ${title} · ${said}.`)
      const { run } = remote
      if (run) {
        setRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)])
        setRuns(await fetchFeedRuns(token, pipeline.id))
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
      // The server takes any ref, and a local id means nothing to it.
      const { mode, ref, name } = unassignedAuthor
      if (
        mode === 'as_identity' &&
        ref &&
        !ref.startsWith('0x') &&
        !unsealedRecords.some((record) => record.seedLocalId === ref)
      ) {
        setError(`Couldn’t find ${name || 'the identity'} to publish unassigned names as. Choose an identity again.`)
        return
      }
      // Try again would send an ended run's own map, so this press starts a new one.
      if (closeRunId && !closeLive) clearConfirm()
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
      clearConfirm,
      closeLive,
      closeRunId,
      feedless,
      feedUrl,
      finishPersist,
      publicationName,
      setError,
      setStatusNote,
      unassignedAuthor,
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
