import { type FC, useCallback, useEffect, useMemo, useRef } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import type { FieldMapping } from '@seedprotocol/mapping'
import PageContainer from '~/components/Page/PageContainer'
import { UNNAMED, shortenHex } from '@permapress/imprint'
import PageHeader from '~/components/Page/PageHeader'
import FeedMapDialogs from '~/components/Feed/FeedMapDialogs'
import FeedMapMore from '~/components/Feed/FeedMapMore'
import CommitRow from '~/components/Feed/CommitRow'
import type { FeedMapLayoutProps } from '~/components/Feed/feedMapLayout'
import FeedMapOnePage from '~/components/Feed/FeedMapOnePage'
import FeedMapSetup from '~/components/Feed/setup/FeedMapSetup'
import FeedLink from '~/components/Feed/FeedLink'
import { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'
import PremiumNeededFact from '~/components/Feed/PremiumNeededFact'
import RunsSection from '~/components/Feed/RunsSection'
import { siteOfFeed } from '~/components/Republish/RepublishStart'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { useSupportSession } from '~/support/SupportSessionContext'
import {
  SUPPORT_CREATE_WITHHELD,
  SUPPORT_NEEDS_PREMIUM,
  SUPPORT_LOAD_FAILED,
  supportRefusalLine,
} from '~/support/supportCopy'
import './feedMap.css'
import { parseFeedPipelineId } from '~/helpers/autoPublishApi'
import { startDeleteDraft, startDeletePipeline } from '~/helpers/autoPublishDelete'
import {
  feedMapDraftHasWork,
  readFeedMapDraft,
  saveFirstFact,
  type FeedMapDraft,
} from '~/helpers/feedMapDraft'
import { canShowPersistActions } from '~/helpers/feedMapFirstPublish'
import {
  DELETE_BUSY_FACT,
  DELETE_REPUBLISH_FACT,
  linkNeededFact,
} from '~/helpers/feedPipelineFacts'
import { isRunInFlight } from '~/helpers/feedRunRows'
import { useFeature, useFeatureState } from '~/helpers/features'
import { useTrashItems } from '~/helpers/trash'
import { useFeedAuthors } from '~/hooks/useFeedAuthors'
import { useFeedLink } from '~/hooks/useFeedLink'
import { useFeedMapDraft } from '~/hooks/useFeedMapDraft'
import { useFeedMapPersist } from '~/hooks/useFeedMapPersist'
import { useFeedMapRoute } from '~/hooks/useFeedMapRoute'
import { errorMessage, useFeedMapStatus } from '~/hooks/useFeedMapStatus'
import { useFeedTest } from '~/hooks/useFeedTest'
import { useFeedSample } from '~/hooks/useFeedSample'
import { useLatestCallback } from '~/hooks/useLatestCallback'
import { useLocalFeedMapDraft, type DraftWrite } from '~/hooks/useLocalFeedMapDraft'
import { usePipeline } from '~/hooks/usePipeline'
import { usePipelineRuns } from '~/hooks/usePipelineRuns'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { usePublicationChoice } from '~/hooks/usePublicationChoice'
import { useSampleGuest } from '~/hooks/useSampleGuest'
import { useSetupNav } from '~/hooks/useSetupNav'
import { useAutomationHold } from '~/hooks/useRunHold'
import { useRepublishSetup } from '~/hooks/useRepublishSetup'
import { useRouteVisit } from '~/hooks/useRouteVisit'
import { republishBlocksDelete } from '~/helpers/republishView'
import { useTestFix } from '~/hooks/useTestFix'
import { settingsPath } from '~/pages/settingsTabs'

/**
 * Premium RSS → Post field map (0089 / 0114 / 0116–0118 / 0120–0123 / 0139–0141).
 * Sequence: Feed → When → Publication → Map, then Runs. Save commits paused; Run test
 * seals nothing: in Setup its answers are in the Publish step (useFeedTest, TestResults), in the
 * older layout it opens the plan guest. Turn on starts the pipeline.
 * Draft publication + identities publish on this page at Save or Turn on.
 *
 * This page decides who may open the map, calls the hooks, works out the facts they add up to, and
 * hands all of it to one of two layouts: FeedMapSetup, the steps behind `auto-publish-redesign`
 * (0298), or FeedMapOnePage, the single column. It also makes the parts both layouts place
 * (FeedMapLayoutProps), such as the verbs, Runs and the dialogs.
 *
 * "Checking subscription…" takes a layout's place and unmounts it, so what the author has typed,
 * chosen or tested is kept in this page's hooks, in `src/hooks/`: useFeedSample (the feed and its
 * sample), useFeedMapDraft (When and the map), usePublicationChoice, useFeedAuthors, usePipeline
 * (the saved pipeline), usePipelineRuns, useSampleGuest, useFeedMapPersist (Save and Turn on),
 * useFeedMapStatus, useLocalFeedMapDraft (the draft in localStorage), and for Setup useSetupNav,
 * useRepublishSetup, useFeedTest and useTestFix.
 */
const FeedMap: FC<{
  pipelineIdParam: string | undefined
  draftIdParam: string | undefined
  /** Save is about to move the URL to this pipeline: keep the page. */
  onMoveTo: (pipelineId: number) => void
}> = ({ pipelineIdParam, draftIdParam, onMoveTo }) => {
  const routePipelineId = parseFeedPipelineId(pipelineIdParam)
  const navigate = useNavigate()
  // Support mode (0219, 0224): staff act for the owner with a support token. Requests carry it
  // in place of the owner's billing session, and the owner's records come from the network.
  const support = useSupportSession()
  const supportSession = support.active ? support.session : null
  const entitlement = usePremiumEntitlement()
  const billing = useBillingSession()
  const billingEnabled = support.active || entitlement.billingEnabled
  const isPremium = support.active ? Boolean(supportSession?.premium) : entitlement.isPremium
  const entitlementLoading = support.active ? !supportSession : entitlement.loading
  const token = support.active ? support.token : billing.token
  const billingEnsureSession = billing.ensureSession
  const supportToken = support.active ? support.token : null
  // Turn on and Try again both publish under the owner's name (0250).
  const supportMayPublish = Boolean(supportSession?.canTurnOn && supportSession.grantActive)
  const mayPublish = !support.active || supportMayPublish
  const ensureSession = useCallback(
    async () => supportToken ?? billingEnsureSession(),
    [supportToken, billingEnsureSession],
  )
  // null until the subscription status settles.
  const isPremiumRef = useRef<boolean | null>(null)
  isPremiumRef.current = entitlementLoading ? null : isPremium
  const trash = useTrashItems()
  const walletLower = supportToken
    ? supportSession?.ownerAddress.toLowerCase() ?? ''
    : billing.sessionAddress ?? ''

  // One read of the owned identities: the items publish, the picker reads `owned` (G14-12).
  const identities = useOwnedIdentityRows()
  const status = useFeedMapStatus({
    ensureSession,
    noteSupportRefusal: support.active ? support.noteRefusal : null,
  })
  const { busy, setBusy, setError, setStatusNote } = status

  // Hooks further down own these; a section calls them at event time, after every hook ran.
  const persistDraft = useLatestCallback((next?: DraftWrite) => localDraft.persistDraft(next))
  const clearGuest = useLatestCallback(() => guest.clear())
  // A new sample writes the map and clears the guest in the same tick.
  const onSampleMapped = useLatestCallback((next: FieldMapping[] | undefined) => {
    if (next) map.replaceMappings(next)
    clearGuest()
  })
  const getMappings = useLatestCallback(() => map.mappingsRef.current)

  const publication = usePublicationChoice({ support, trash, status, persistDraft })
  const { setPublicationSeedUid, setPublicationLocalId } = publication
  const pipe = usePipeline({ supportToken, supportGrantActive: supportSession?.grantActive, status })
  const { pipeline, setPipeline } = pipe
  const runs = usePipelineRuns({ pipeline, setPipeline, token, status })
  const { setRuns } = runs
  const sample = useFeedSample({ getMappings, onSampleMapped, status })
  const { setFeedUrl, keepMapFor, loadSampleForUrl } = sample
  const map = useFeedMapDraft({
    sources: sample.sources,
    identityRows: identities.rows,
    persistDraft,
    setStatusNote,
  })
  const { mappingsRef, setMappings, setPublishWhen, setUnassignedAuthor } = map
  const { pipelineChecked, keepAcrossRoute } = useFeedMapRoute({
    routePipelineId,
    wallet: support.active ? walletLower : billing.walletAddress ?? '',
    isPremiumRef,
    status,
    publication,
    pipe,
    runs,
    sample,
    map,
    clearGuest,
  })

  const onRestoreDraft = useLatestCallback((draft: FeedMapDraft) => {
    if (draft.publicationSeedUid) setPublicationSeedUid(draft.publicationSeedUid)
    if (draft.publicationLocalId) setPublicationLocalId(draft.publicationLocalId)
    if (draft.feedUrl) {
      setFeedUrl(draft.feedUrl)
      keepMapFor(draft.feedUrl)
    }
    if (draft.mappings?.length) setMappings(draft.mappings)
    if (draft.publishWhen) setPublishWhen(draft.publishWhen)
    if (draft.unassignedAuthor) setUnassignedAuthor(draft.unassignedAuthor)
  })
  const resumeSample = useLatestCallback(async (url: string) => {
    const token = await ensureSession()
    if (!token) return
    // The error line stays: a Save that failed while this page was away may have just said why.
    setBusy(true)
    try {
      await loadSampleForUrl(token, url, {
        keepMappings: mappingsRef.current.length > 0,
        existingMappings: mappingsRef.current,
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  })
  const localDraft = useLocalFeedMapDraft({
    route: { draftIdParam, pipelineIdParam, routePipelineId, navigate },
    walletLower,
    pipeline,
    pipelineChecked,
    ensureSession,
    refs: {
      publicationIdsRef: publication.idsRef,
      mappingsRef,
      publishWhenRef: map.publishWhenRef,
      unassignedAuthorRef: map.unassignedAuthorRef,
    },
    onRestore: onRestoreDraft,
    canResumeSample: !entitlementLoading && isPremium && Boolean(walletLower),
    resumeSample,
  })
  const { clearDraft } = localDraft

  const automationHold = useAutomationHold()
  const guest = useSampleGuest({
    sources: sample.sources,
    mappings: map.mappings,
    mappingsRef,
    deriveBag: map.deriveBag,
    busy,
    ensureSession,
    onToggleAssembleBlock: map.handleToggleAssembleBlock,
  })

  // After Save or Turn on: the draft is a pipeline now, and the URL says which. A saved map makes
  // earlier tests stale, so the Re-publish's tests are read again (declared below).
  const onSaved = useLatestCallback((savedId: number | undefined, previousId: number | undefined) => {
    clearDraft()
    void republish.reread()
    if (savedId && savedId !== previousId) {
      keepAcrossRoute()
      onMoveTo(savedId)
      navigate(`/auto-publish/${savedId}`, { replace: true })
    }
  })
  const persist = useFeedMapPersist({
    ensureSession,
    status,
    sample,
    map,
    publication,
    identityRows: identities.rows,
    pipeline: pipe,
    setRuns,
    openTestPlan: guest.openTestPlan,
    supportToken,
    draftId: localDraft.draftId,
    walletLower,
    onSaved,
  })
  // A draft title's local id until it is published; Save points a stand-in at the uid (0246).
  const standIns = useFeature('stand-ins')
  const keeperRef = publication.publicationSeedUid || publication.publicationLocalId
  const authors = useFeedAuthors({
    ensureSession,
    mayPublish,
    status,
    map,
    sample,
    pipeline,
    setPipeline,
    runs: runs.runs,
    setRuns,
    identityRows: identities.rows,
    ownedIdentities: identities.owned,
    publication: standIns
      ? keeperRef
        ? { ref: keeperRef, name: publication.displayName || 'this publication' }
        : null
      : undefined,
  })

  // Behind its flag, Setup is steps, one step's settings and the post (0298).
  const { on: redesign, pending: layoutPending } = useFeatureState('auto-publish-redesign')
  // The Re-publish tab (plan 4): the redesign only, never in support mode (calls 1 and 11).
  const republishOn = useFeature('archive-migration') && redesign && !support.active && routePipelineId != null
  const nav = useSetupNav({ republishOn })
  const { setTab, setChosenStep } = nav
  const republishSetup = useRepublishSetup({
    pipelineId: routePipelineId ?? null,
    republishOn,
    isPremium,
    pipeline,
    status,
    sample,
    map,
    openTestPlan: guest.openTestPlan,
    nav,
  })
  const { republish, feedless } = republishSetup
  // The feed's site has to link back before Turn on (0345). Its row names a published title, so a
  // draft publication has none yet.
  const linkOn = useFeature('feed-link-back') && !feedless
  const pageFeedUrl = sample.feedUrl.trim()
  const savedFeed = Boolean(pipeline && pipeline.feedUrl === pageFeedUrl)
  const feedLink = useFeedLink({
    feedUrl: pageFeedUrl,
    publicationSeedUid: publication.publicationSeedUid,
    enabled: linkOn && isPremium && (savedFeed || sample.loadedUrl === pageFeedUrl),
    token,
    ensureSession,
  })
  const savedLink =
    linkOn && savedFeed && pipeline?.publicationSeedUid === publication.publicationSeedUid ? pipeline.link : null
  /** Null while nobody has said. */
  const linked = !linkOn
    ? null
    : publication.publicationSeedUid
      ? (feedLink.link?.passed ?? savedLink?.passed ?? null)
      : false
  // A refused Turn on may have found the link gone.
  const reloadFeedLink = useRef(feedLink.reload)
  reloadFeedLink.current = feedLink.reload
  const saveFailed = persist.confirmRun?.state === 'failed' || Boolean(status.error)
  useEffect(() => {
    if (saveFailed) void reloadFeedLink.current()
  }, [saveFailed])
  // Run test over the feed: the server's answers, for the settings it started on.
  const { pageConfig, savedConfig } = map
  const pageSettings = useMemo(
    () => pageConfig({ feedUrl: sample.feedUrl, publicationSeedUid: publication.publicationSeedUid }),
    [pageConfig, publication.publicationSeedUid, sample.feedUrl],
  )
  const testSettings = useMemo(
    () => (pipeline ? { page: pageSettings, saved: savedConfig(pipeline) } : null),
    [pageSettings, pipeline, savedConfig],
  )
  const feedTest = useFeedTest({
    pipelineId: pipeline?.id ?? null,
    feedItems: sample.feedItems,
    previewIndex: sample.sampleIndex,
    settings: testSettings,
    uidSwaps: map.uidSwaps,
    ensureSession,
    noteSupportRefusal: support.active ? support.noteRefusal : null,
    onNoSession: () => setError('Sign in to billing to run a test.'),
  })
  const testFix = useTestFix()
  const runFeedTest = () => {
    setTab('setup')
    setChosenStep('publish')
    testFix.close()
    setError(null)
    setStatusNote(null)
    void feedTest.run()
  }

  if (support.active && !supportSession) {
    return (
      <PageContainer>
        <PageHeader
          title="Auto-publish"
          description={
            support.refusal
              ? supportRefusalLine(support.refusal)
              : support.loadFailed
                ? SUPPORT_LOAD_FAILED
                : 'Opening the owner’s Auto-publish…'
          }
        />
      </PageContainer>
    )
  }
  if (supportSession && !routePipelineId && (!supportSession.canCreate || !supportSession.premium)) {
    return (
      <PageContainer>
        <PageHeader
          title="Auto-publish"
          description={supportSession.canCreate ? SUPPORT_NEEDS_PREMIUM : SUPPORT_CREATE_WITHHELD}
        />
      </PageContainer>
    )
  }

  // A saved feed stays readable without Premium, so it can say why it is off (0222).
  if (!billingEnabled || (!entitlementLoading && !isPremium && !routePipelineId)) {
    return <Navigate to={settingsPath('premium')} replace />
  }

  // Which layout waits for the API's capabilities, so the older one doesn't show first.
  if (entitlementLoading || layoutPending) {
    return (
      <PageContainer>
        <PageHeader
          title="Auto-publish"
          description={entitlementLoading ? 'Checking subscription…' : 'Opening Auto-publish…'}
        />
      </PageContainer>
    )
  }

  const { sources, feedItems, feedUrl } = sample
  const { mappings } = map
  const { publicationSeedUid, hasPublication } = publication
  const canPersistPipeline = canShowPersistActions({
    publicationNamed: publication.named,
    hasMappings: mappings.length > 0,
  })
  // Run test and Turn on read the saved pipeline, so they wait for Save (0150).
  const unsavedParts = pipeline ? map.unsavedAgainst(pipeline, { feedUrl, publicationSeedUid }) : null
  const saveFirst = saveFirstFact(unsavedParts, { enabled: Boolean(pipeline?.enabled) })
  // Nothing to save; Run test is for a saved map that isn't running (0153).
  const pageSaved = Boolean(pipeline) && unsavedParts?.length === 0
  const canRunTest =
    mappings.length > 0 && sources.length > 0 && pageSaved && !pipeline?.enabled && !(redesign && authors.writing)
  // A feed test reads the feed, so the previewed item has to be from it.
  const testHold =
    !redesign || !pipeline || pipeline.enabled
      ? null
      : feedless
        ? 'This site has no feed. Test its posts in Re-publish.'
        : sample.republishSample
          ? 'This post comes from the Re-publish. Reload the feed in Feed to test it.'
          : null
  const testing = redesign && feedTest.running
  const feedAnswered = feedItems.length > 0 || sources.length > 0 || Boolean(pipeline)
  // Every write needs Premium, so a saved feed without it draws none (principle 15, 0222).
  const needsPremium = Boolean(pipeline) && !isPremium
  const premiumNeededFact = (
    <PremiumNeededFact supportActive={support.active} pipelineEnabled={Boolean(pipeline?.enabled)} />
  )

  // Support mode: a running feed is read-only apart from authors and Turn off (0224), and a
  // refusal makes the whole page read-only with the unsaved edit still on screen (0219).
  const supportRefusal = support.active ? support.refusal : null
  const supportRunning = support.active && Boolean(pipeline?.enabled)

  // An empty map has nothing to delete (0158).
  const hasDraftWork = feedMapDraftHasWork(readFeedMapDraft(walletLower, localDraft.draftId))
  const handleDelete = () => {
    if (pipeline) {
      startDeletePipeline({
        ensureSession,
        walletLower,
        pipeline,
        title: publication.displayName.trim() || shortenHex(pipeline.publicationSeedUid),
      })
    } else {
      startDeleteDraft({ walletLower, draftId: localDraft.draftId })
    }
    // The page closes onto the list at once and the window runs there, unsaved edits and all.
    navigate('/auto-publish')
  }

  const linkBack =
    linkOn && !needsPremium && feedAnswered && pageFeedUrl ? (
      <FeedLink
        feedLink={feedLink}
        identities={identities}
        publication={
          publicationSeedUid
            ? {
                seedUid: publicationSeedUid,
                data: (publication.selectedPublication ?? {}) as unknown as Record<string, unknown>,
              }
            : null
        }
        publicationName={publication.displayName || UNNAMED.Publication}
        busy={busy}
      />
    ) : undefined
  const linkFact = linkOn && !(savedLink && linked) ? linkNeededFact(pipeline) : null
  const openLink = () => {
    if (redesign) {
      setTab('setup')
      setChosenStep('feed')
      return
    }
    const address = document.getElementById('feed-url')
    address?.scrollIntoView({ block: 'start' })
    address?.focus({ preventScroll: true })
  }

  const dialogs = (
    <FeedMapDialogs guest={guest.guest} publication={publication} authors={authors} persist={persist} busy={busy} />
  )

  const more =
    // Deleting is the owner's alone (0219).
    support.active || !(pipeline || hasDraftWork) ? undefined : (
      <FeedMapMore
        verb={pipeline ? 'Delete' : 'Delete draft'}
        busyFact={
          republishBlocksDelete(pipeline?.republish, republish.migrations)
            ? DELETE_REPUBLISH_FACT
            : runs.runs.some((run) => isRunInFlight(run))
              ? DELETE_BUSY_FACT
              : null
        }
        disabled={busy || testing}
        onDelete={handleDelete}
      />
    )

  const commitRow = (
    <CommitRow
      needsPremium={needsPremium}
      premiumNeededFact={premiumNeededFact}
      canPersist={canPersistPipeline}
      supportRunning={supportRunning}
      turnOnWithheld={
        support.active && !supportMayPublish ? (supportSession?.canTurnOn ? 'inactive' : 'hidden') : null
      }
      turnOnHold={automationHold?.turnOn ?? null}
      linkHold={
        linked === false
          ? { site: feedLink.link?.site ?? savedLink?.site ?? siteOfFeed(pageFeedUrl), onOpen: openLink }
          : null
      }
      busy={busy}
      pageSaved={pageSaved}
      canRunTest={canRunTest}
      testing={testing}
      testHold={testHold}
      hasPipeline={Boolean(pipeline)}
      pipelineEnabled={Boolean(pipeline?.enabled)}
      persistWorking={persist.persistWorking}
      chipLabel={persist.publishChipLabel ?? authors.publishChipLabel}
      saveFirst={saveFirst}
      unassignedFact={authors.unassignedFact}
      mapEmpty={mappings.length === 0}
      onSave={() => persist.requestPersist('save', authors.unassignedFact)}
      onRunTest={redesign ? runFeedTest : () => void persist.handleRunTest()}
      onPause={() => void pipe.handlePausePipeline()}
      onTurnOn={() => persist.requestPersist('turnOn', authors.unassignedFact)}
    />
  )

  const runsSection = (
    <RunsSection
      runs={runs.runs}
      pipeline={pipeline}
      republishes={republish.migrations}
      revokedRuns={runs.revokedRuns}
      runArrived={runs.runArrived}
      checking={runs.checking}
      retryingRunId={runs.retryingRunId}
      cancellingRunId={runs.cancellingRunId}
      onCheckNow={() => void runs.handleCheckNow()}
      onRetry={(runId) => void runs.handleRetryRun(runId)}
      mayRetry={mayPublish}
      onCancel={(runId) => void runs.handleCancelRun(runId)}
      isAuthorAssigned={authors.isAuthorAssigned}
      busy={busy}
      needsPremium={needsPremium}
      supportActive={support.active}
      hasPublication={hasPublication}
      publicationSeedUid={publicationSeedUid}
      automationActive={pipe.automationActive}
      onDisconnect={() => void pipe.handleDisconnectAutomation()}
      disconnectHold={automationHold?.disconnect ?? null}
      assigningRunId={authors.assigningRunId}
      onAssigningRunIdChange={authors.setAssigningRunId}
      authorsSourceId={authors.authorsMapping?.sourceId}
      identities={identities.owned}
      keeper={authors.keeper}
      onAssign={(name, ref) => void authors.assignHeldAuthor(name, ref)}
    />
  )

  const layout: FeedMapLayoutProps = {
    support: {
      session: supportSession,
      active: support.active,
      running: supportRunning,
      refusal: supportRefusal,
      recordsError: support.active ? support.recordsError : null,
    },
    status,
    persistDraft,
    sample,
    map,
    publication,
    pipe,
    runs,
    authors,
    guest,
    facts: { feedAnswered, needsPremium, linkFact },
    parts: { dialogs, more, commitRow, runsSection, linkBack, premiumNeededFact },
  }

  return redesign ? (
    <FeedMapSetup
      {...layout}
      nav={nav}
      republishOn={republishOn}
      republishSetup={republishSetup}
      linked={linked}
      pageSaved={pageSaved}
      ownedIdentities={identities.owned}
      test={{
        feedTest,
        settings: testSettings,
        pageSettings,
        fix: testFix,
        hold: testHold,
        canRun: canRunTest,
        run: runFeedTest,
      }}
    />
  ) : (
    <FeedMapOnePage {...layout} />
  )
}

const routeKey = (pipelineId: string | undefined, draftId: string | undefined) => `${pipelineId ?? ''}|${draftId ?? ''}`

/** The three Auto-publish routes share this element, so each map is its own visit. */
const FeedMapPage: FC = () => {
  const { pipelineId, draftId } = useParams<{ pipelineId?: string; draftId?: string }>()
  const { visit, keepFor } = useRouteVisit(routeKey(pipelineId, draftId))
  const onMoveTo = useCallback((id: number) => keepFor(routeKey(String(id), undefined)), [keepFor])
  return <FeedMap key={visit} pipelineIdParam={pipelineId} draftIdParam={draftId} onMoveTo={onMoveTo} />
}

export default FeedMapPage
