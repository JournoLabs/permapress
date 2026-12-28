import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { rssItemToSources, type FieldMapping } from '@seedprotocol/mapping'
import PageContainer from '~/components/Page/PageContainer'
import { UNNAMED, shortenHex, type CanonicalHome } from '@permapress/imprint'
import PageHeader from '~/components/Page/PageHeader'
import FeedMapMore from '~/components/Feed/FeedMapMore'
import CommitRow from '~/components/Feed/CommitRow'
import FeedMapPublishConfirm from '~/components/Feed/FeedMapPublishConfirm'
import HeldReleaseDialog from '~/components/Feed/HeldReleaseDialog'
import FeedLink from '~/components/Feed/FeedLink'
import FeedSection from '~/components/Feed/FeedSection'
import { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'
import MapSection from '~/components/Feed/MapSection'
import PremiumNeededFact from '~/components/Feed/PremiumNeededFact'
import PublicationSection from '~/components/Feed/PublicationSection'
import ResolvePreviewPanel from '~/components/Feed/ResolvePreviewPanel'
import RunsSection from '~/components/Feed/RunsSection'
import SamplePageGuest from '~/components/Feed/SamplePageGuest'
import FixNote from '~/components/Feed/setup/FixNote'
import PostPreview from '~/components/Feed/setup/PostPreview'
import TestResults from '~/components/Feed/setup/TestResults'
import WhichItemsStep from '~/components/Feed/setup/WhichItemsStep'
import SetupLayout, { type FeedMapTab } from '~/components/Feed/setup/SetupLayout'
import SupportBanner from '~/components/Feed/SupportBanner'
import RepublishTab from '~/components/Republish/RepublishTab'
import { siteOfFeed } from '~/components/Republish/RepublishStart'
import WhenSection from '~/components/Feed/WhenSection'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { useSupportSession } from '~/support/SupportSessionContext'
import {
  SUPPORT_CREATE_WITHHELD,
  SUPPORT_NEEDS_PREMIUM,
  supportErrorSentence,
  supportRefusalLine,
} from '~/support/supportCopy'
import './feedMap.css'
import { parseFeedPipelineId } from '~/helpers/autoPublishApi'
import { startDeleteDraft, startDeletePipeline } from '~/helpers/autoPublishDelete'
import {
  feedMapDraftHasWork,
  feedTestSettingsKey,
  readFeedMapDraft,
  saveFirstFact,
  type FeedMapDraft,
} from '~/helpers/feedMapDraft'
import { canShowPersistActions } from '~/helpers/feedMapFirstPublish'
import {
  DELETE_BUSY_FACT,
  DELETE_REPUBLISH_FACT,
  feedMapDescription,
  feedMapTitle,
  linkNeededFact,
  pipelineStatusLine,
  supportChangedFact,
} from '~/helpers/feedPipelineFacts'
import {
  answerLine,
  feedItemKey,
  fixNoteLine,
  indexOfItem,
  previewLine,
  testHeading,
  type FeedTestItem,
  type FeedTestRow,
  type FixTarget,
} from '~/helpers/feedTest'
import { isRunInFlight } from '~/helpers/feedRunRows'
import { isWhenActive } from '~/helpers/feedMapWhen'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import { composeSamplePreview } from '~/helpers/feedMapSamplePreview'
import { feedMapSteps, firstFeedMapStep, type FeedMapStepId } from '~/helpers/feedMapSteps'
import { useFeature, useFeatureState } from '~/helpers/features'
import { RUN_KINDS } from '~/helpers/runKinds'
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
import { useAutomationHold } from '~/hooks/useRunHold'
import { useRepublish } from '~/hooks/useRepublish'
import { useRouteVisit } from '~/hooks/useRouteVisit'
import { isInspected, republishBlocksDelete, sampleIndexOf, tabLabel } from '~/helpers/republishView'
import type { TestResult } from '~/helpers/republishApi'
import { composeFeedMapTestPlan, itemXmlFromFeed } from '~/helpers/feedMapTestPlan'
import { testAnswer } from '~/helpers/testAnswer'
import { testedPreview } from '~/helpers/testedPreview'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import { parseUnassignedAuthor, republishDefault } from '~/helpers/unassignedAuthor'
import { settingsPath } from '~/pages/settingsTabs'

/**
 * Premium RSS → Post field map (0089 / 0114 / 0116–0118 / 0120–0123 / 0139–0141).
 * Sequence: Feed → When → Publication → Map, then Runs. Save commits paused; Run test
 * seals nothing: in Setup its answers are in the Publish step (useFeedTest, TestResults), in the
 * older layout it opens the plan guest. Turn on starts the pipeline.
 * Draft publication + identities publish on this page at Save or Turn on.
 *
 * Each section's state is a hook in `src/hooks/` and its markup a component in
 * `src/components/Feed/`: Feed is useFeedSample and FeedSection, When is useFeedMapDraft and
 * WhenSection, Publication is usePublicationChoice and PublicationSection, Map is
 * useFeedMapDraft, useSampleGuest (row Preview, the guest), useFeedAuthors (the authors row)
 * and MapSection with CommitRow (useFeedMapPersist), Runs is usePipelineRuns and RunsSection.
 * usePipeline holds the saved pipeline, useFeedMapStatus the shared status, and
 * useLocalFeedMapDraft the draft in localStorage. This page reads the route, loads a saved
 * pipeline into every section, and lays them out.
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
  const rereadRepublish = useRef<(() => Promise<void>) | null>(null)
  const onSaved = useCallback(
    (savedId: number | undefined, previousId: number | undefined) => {
      clearDraft()
      void rereadRepublish.current?.()
      if (savedId && savedId !== previousId) {
        keepAcrossRoute()
        onMoveTo(savedId)
        navigate(`/auto-publish/${savedId}`, { replace: true })
      }
    },
    [clearDraft, keepAcrossRoute, navigate, onMoveTo],
  )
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
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTabState] = useState<FeedMapTab>('setup')
  // The Re-publish tab (plan 4): the redesign only, never in support mode (calls 1 and 11).
  const republishOn = useFeature('archive-migration') && redesign && !support.active && routePipelineId != null
  const republish = useRepublish({ pipelineId: routePipelineId ?? null, enabled: republishOn })
  rereadRepublish.current = republish.reread
  // `?tab=republish` opens it; the flags settle after the first render.
  const wantsRepublish = searchParams.get('tab') === 'republish'
  useEffect(() => {
    if (republishOn && wantsRepublish) setTabState('republish')
  }, [republishOn, wantsRepublish])
  // Home for the Re-publish's posts, chosen on Which posts and written by the confirm (P12).
  const [republishHome, setRepublishHome] = useState<CanonicalHome>('source')
  // A pipeline with no feed shapes its map from the Re-publish's posts (plan 4).
  const feedless = Boolean(republishOn && pipeline && !pipeline.feedUrl)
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
  const republishReady = republish.migration && isInspected(republish.migration) ? republish.migration.id : null
  const loadedRepublishSample = useRef<number | null>(null)
  useEffect(() => {
    // Reading a post off the site needs Premium.
    if (!isPremium || !feedless || republishReady == null || loadedRepublishSample.current === republishReady) return
    loadedRepublishSample.current = republishReady
    const saved = pipeline?.mappingDocument.mappings ?? []
    void status.withSession('Sign in to billing to load a sample.', async (token) => {
      await sample.loadRepublishSample(token, republishReady, 0, {
        keepMappings: saved.length > 0,
        existingMappings: saved,
      })
    })
  }, [feedless, isPremium, pipeline, republishReady, sample, status])
  /** Test's Open in Setup: Shape the post, with that post as the sample. */
  const openInSetup = (candidateId: number) => {
    const m = republish.migration
    const index = sampleIndexOf(republish.candidates, candidateId)
    setTabState('setup')
    setChosenStep('shape')
    if (!m || index == null) return
    void status.withSession('Sign in to billing to load a sample.', async (token) => {
      await sample.loadRepublishSample(token, m.id, index, 'page')
    })
  }
  /** A test's result in 0123's guest: the item the map read, through the map as it is now. */
  const openTestResult = (result: TestResult) => {
    const itemSources = rssItemToSources(result.rawItem)
    const mappings = map.mappingsRef.current
    const model = composeSamplePreview(itemSources, mappings, POST_FEED_MAP_TARGETS)
    const plan = composeFeedMapTestPlan({
      sources: itemSources,
      mappings,
      sampleXml: JSON.stringify(result.rawItem, null, 2),
      publishWhen: map.publishWhen,
      preview: model,
      answer: testAnswer(result),
    })
    guest.openTestPlan(model, plan)
  }
  const setTab = (next: FeedMapTab) => {
    setTabState(next)
    if ((next === 'republish') !== wantsRepublish) {
      setSearchParams(
        (params) => {
          const out = new URLSearchParams(params)
          if (next === 'republish') out.set('tab', 'republish')
          else out.delete('tab')
          return out
        },
        { replace: true },
      )
    }
  }
  const [chosenStep, setChosenStep] = useState<FeedMapStepId | null>(null)
  // The post the map makes from the sample item, as the guest composes it; it follows the map.
  const previewModel = useMemo(
    () => (redesign && sample.sources.length > 0 ? composeSamplePreview(sample.sources, map.mappings) : null),
    [map.mappings, redesign, sample.sources],
  )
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
  // A Re-publish's post isn't in the feed, so no row of a feed test is about it.
  const loadedKeys = useMemo(
    () => (sample.republishSample ? [] : sample.feedItems.map((item, index) => feedItemKey(item, index))),
    [sample.feedItems, sample.republishSample],
  )
  const previewKey = loadedKeys[sample.sampleIndex] ?? null
  // Turned on, or without Premium, there is no Run test for the answers to belong to.
  const shownTest = pipeline?.enabled || !isPremium ? null : feedTest.test
  const previewRow = feedTest.stale ? undefined : shownTest?.rows.find((row) => row.item.key === previewKey)
  const previewAnswer = previewRow?.state === 'done' ? previewRow.answer : null
  const testLine = previewKey ? previewLine(shownTest, previewKey, feedTest.stale) : null
  const testedBag = previewRow?.answer?.bag ?? null
  const testedModel = useMemo(
    () =>
      testedBag
        ? testedPreview({
            bag: testedBag,
            sources: sample.feedItems[sample.sampleIndex] ?? [],
            mappings: map.mappings,
            identities: identities.owned,
          })
        : null,
    [identities.owned, map.mappings, sample.feedItems, sample.sampleIndex, testedBag],
  )
  // Without a bag the post is the sample's, and until it loads that is the last item's.
  const answerWaits = sample.switching && !testedModel
  const itemXml = useMemo(
    () => (redesign ? itemXmlFromFeed(sample.feedXml, sample.sampleIndex) : null),
    [redesign, sample.feedXml, sample.sampleIndex],
  )
  const pageKey = useMemo(() => feedTestSettingsKey(pageSettings, map.uidSwaps), [map.uidSwaps, pageSettings])
  // The problem being fixed, and the settings as they were when its step was opened.
  const [fix, setFix] = useState<{ row: FeedTestRow; target: FixTarget; from: string; token: number } | null>(null)
  const [scrollToPost, setScrollToPost] = useState(0)
  // The buttons that open a fix, go back and test again go away when pressed; the focus moves on.
  const fixNote = useRef<HTMLDivElement>(null)
  const testHeadingRef = useRef<HTMLHeadingElement>(null)
  const [focusOn, setFocusOn] = useState<{ part: 'note' | 'test' } | null>(null)
  useEffect(() => {
    if (focusOn) (focusOn.part === 'note' ? fixNote : testHeadingRef).current?.focus({ preventScroll: true })
  }, [focusOn])
  const showTestedItem = (item: FeedTestItem) => {
    const index = sample.republishSample ? -1 : indexOfItem(sample.feedItems, item)
    if (index !== -1) void sample.selectSampleIndex(index)
  }
  const runFeedTest = () => {
    setTab('setup')
    setChosenStep('publish')
    setFix(null)
    setError(null)
    setStatusNote(null)
    void feedTest.run()
  }

  // Setup loads the sample once a typed address looks like one and typing pauses (0298).
  const autoLoad = useRef<number | undefined>(undefined)
  const loadSampleNow = useLatestCallback(() => {
    if (busy) {
      autoLoad.current = window.setTimeout(loadSampleNow, 500)
      return
    }
    void sample.handlePreview()
  })
  useEffect(() => () => window.clearTimeout(autoLoad.current), [])
  const loadSampleSoon = (url: string) => {
    window.clearTimeout(autoLoad.current)
    if (/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url.trim())) autoLoad.current = window.setTimeout(loadSampleNow, 800)
  }

  if (support.active && !supportSession) {
    return (
      <PageContainer>
        <PageHeader
          title="Auto-publish"
          description={
            support.refusal ? supportRefusalLine(support.refusal) : 'Opening the owner’s Auto-publish…'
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

  // The dialogs both layouts share: Run test's guest, the confirms and the held-items ask.
  const dialogs = (
    <>
      <SamplePageGuest
        {...guest.guest}
        publicationName={publication.displayName || UNNAMED.Publication}
        publicationAccent={publication.accent}
        publication={publication.selectedPublication}
      />
      <FeedMapPublishConfirm
        open={Boolean(authors.authorPublish)}
        copy={authors.authorPublish?.copy ?? null}
        items={authors.authorPublishItems}
        busy={busy}
        run={authors.authorRun}
        needs={RUN_KINDS['feed-map-authors']!.needs}
        liveStepIndex={authors.publishStepIndex}
        onCancel={authors.cancelAuthorPublish}
        onConfirm={() => void authors.confirmAuthorPublish()}
        onHide={authors.hideAuthorPublish}
        onDone={authors.doneAuthorPublish}
        onRetry={authors.retryAuthorPublish}
      />
      <HeldReleaseDialog
        ask={authors.releaseAsk}
        busy={authors.releasing}
        onPublishOne={(runId) => void authors.releaseHeld({ runId })}
        onPublishAll={(names) => void authors.releaseHeld({ names })}
        onNotNow={authors.dismissRelease}
      />
      <FeedMapPublishConfirm
        open={Boolean(persist.confirmCopyState?.needsConfirm && persist.confirmIntent)}
        copy={persist.confirmCopyState}
        items={persist.confirmEstimateItems}
        busy={busy}
        run={persist.confirmRun}
        needs={RUN_KINDS['feed-map-close']!.needs}
        liveStepIndex={persist.publishStepIndex}
        onHide={persist.hideConfirm}
        onDone={persist.cancelConfirm}
        onRetry={persist.retryConfirm}
        onCancel={() => {
          if (busy) return
          persist.cancelConfirm()
        }}
        onConfirm={() => {
          if (!persist.confirmIntent) return
          void persist.finishPersist(
            persist.confirmIntent,
            persist.confirmCopyState?.records ?? persist.unsealedRecords,
            true,
          )
        }}
      />
    </>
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

  const errorLine = status.error ? (
    <p className="mt-4 text-[12.5px] text-danger" role="alert">
      {supportErrorSentence(status.error) ?? status.error}
    </p>
  ) : null

  if (redesign) {
    const steps = feedMapSteps({
      feedUrl,
      feedItemCount: feedItems.length,
      hasSources: sources.length > 0,
      feedAnswered,
      whenActive: isWhenActive(map.publishWhen),
      hasPublication,
      publicationName: publication.displayName,
      mappingCount: mappings.length,
      hasAuthorsLookup: Boolean(authors.authorsMapping),
      authorNameCount: authors.authorNameCount,
      unassignedNameCount: authors.unassignedNameCount,
      heldAuthorItems: authors.heldItemCount,
      pipelineSaved: Boolean(pipeline),
      pipelineEnabled: Boolean(pipeline?.enabled),
      linked,
      testFact: testing
        ? 'Testing…'
        : !shownTest || feedTest.stale
          ? null
          : shownTest.problem?.ran === false
            ? 'The test didn’t run'
            : testHeading(shownTest),
    })
    const chosen = chosenStep && steps.find((s) => s.id === chosenStep)?.open ? chosenStep : null
    const step = chosen ?? firstFeedMapStep(steps)
    const itemCount = feedItems.length || (sources.length > 0 ? 1 : 0)
    const openFix = fix && fix.target.step === step ? fix : null
    // An author's entry is on the page before the server has it (0185); until then a test would miss it.
    const writingAuthors =
      pageSaved && testSettings !== null && feedTestSettingsKey(testSettings.saved, map.uidSwaps) !== pageKey
    // Picking a tested item writes a sample note; over the list it would move the rows.
    const statusLine =
      pipeline || status.statusNote ? (
        <p className="mt-4 text-[12.5px] text-ink-3" aria-live="polite">
          {pipelineStatusLine({ pipeline, statusNote: shownTest ? null : status.statusNote, needsPremium })}
        </p>
      ) : null

    const settings =
      step === 'feed' ? (
        <FeedSection
          feedUrl={feedUrl}
          onFeedUrlChange={(value) => {
            setFeedUrl(value)
            persistDraft({ feedUrl: value })
            loadSampleSoon(value)
          }}
          busy={busy}
          needsPremium={needsPremium}
          onLoadSample={() => void sample.handlePreview()}
          feedItems={feedItems}
          sampleIndex={sample.sampleIndex}
          samplePickerOpen={sample.samplePickerOpen}
          onSamplePickerOpenChange={sample.setSamplePickerOpen}
          onSelectSample={(index) => void sample.selectSampleIndex(index)}
          resolveFacts={sample.resolveFacts}
          inStep
          linkBack={linkBack}
          onRepublishEarlier={republishOn && !sample.republishSample ? () => setTab('republish') : undefined}
        >
          {feedless ? (
            <p className="mt-2 text-[12.5px] text-ink-3">
              This site has no feed. Setup shapes the post from the posts the Re-publish found.
            </p>
          ) : null}
          {sources.length === 0 && pipeline && !feedless ? (
            <p className="mt-2 text-[12.5px] text-ink-3">
              {needsPremium ? premiumNeededFact : 'Reload the feed to restore the map.'}
            </p>
          ) : null}
        </FeedSection>
      ) : step === 'when' ? (
        <WhichItemsStep
          when={map.publishWhen}
          sources={map.mapperSources}
          feedItems={feedItems}
          disabled={busy}
          onChange={map.handleWhenChange}
        />
      ) : step === 'shape' ? (
        <MapSection
          sources={map.mapperSources}
          mappings={mappings}
          onChange={map.handleMappingsChange}
          onAutoMap={map.handleHostAutoMap}
          renderRowExpansion={guest.renderRowExpansion}
          renderLookup={authors.lookupPointer(() => setChosenStep('authors'))}
          inStep
        />
      ) : step === 'authors' ? (
        authors.renderAuthorsStep(openFix?.target.author)
      ) : step === 'publication' ? (
        <PublicationSection
          choice={publication}
          busy={busy}
          supportActive={support.active}
          recordsError={support.active ? support.recordsError : null}
          inStep
        />
      ) : (
        // What publishing does is behind the step's ⓘ; the step shows where it stands.
        <div className="max-w-xl [&>p]:mt-0">
          {statusLine ?? (
            <p className="text-[12.5px] text-ink-3">
              Choose <b className="text-ink">Save</b> to keep these settings, then <b className="text-ink">Turn on</b> to
              start publishing.
            </p>
          )}
          {pipeline && !pipeline.enabled && !needsPremium && (shownTest || !testHold) ? (
            <div className="mt-6">
              <TestResults
                headingRef={testHeadingRef}
                test={shownTest}
                stale={feedTest.stale}
                saved={pageSaved}
                openKey={previewKey}
                loadedKeys={new Set(loadedKeys)}
                selectDisabled={busy}
                canRun={canRunTest && !busy && !testing && !testHold}
                onSelect={(key) => {
                  const row = shownTest?.rows.find((r) => r.item.key === key)
                  if (!row) return
                  showTestedItem(row.item)
                  setScrollToPost((n) => n + 1)
                }}
                onFix={(row, target) => {
                  setFix((prev) => ({ row, target, from: pageKey, token: (prev?.token ?? 0) + 1 }))
                  setChosenStep(target.step)
                  setFocusOn({ part: 'note' })
                }}
                onTestAgain={(key) => {
                  setFocusOn({ part: 'test' })
                  void feedTest.testAgain(key)
                }}
                onRun={() => {
                  setFocusOn({ part: 'test' })
                  runFeedTest()
                }}
                onStop={feedTest.stop}
              />
            </div>
          ) : null}
        </div>
      )

    return (
      <>
        <SetupLayout
          banner={
            supportSession ? (
              <SupportBanner ownerAddress={supportSession.ownerAddress} running={supportRunning} refusal={supportRefusal} />
            ) : undefined
          }
          title={feedMapTitle({ channelTitle: sample.channelTitle, feedUrl })}
          description={
            [linkFact, supportChangedFact(pipeline?.supportChangedAt)].filter(Boolean).join(' ') || undefined
          }
          verbs={tab !== 'republish' && hasPublication && sources.length > 0 ? <div className="[&>div]:mt-0 [&>div]:border-0 [&>div]:pt-0">{commitRow}</div> : null}
          more={more}
          tab={tab}
          onTab={setTab}
          republish={
            republishOn && pipeline
              ? {
                  label: tabLabel(republish.migration),
                  content: (
                    <RepublishTab
                      r={republish}
                      feedSite={siteOfFeed(pipeline.feedUrl)}
                      publicationName={publication.displayName || UNNAMED.Publication}
                      publication={
                        publication.selectedPublication?.seedUid
                          ? {
                              seedUid: publication.selectedPublication.seedUid,
                              data: publication.selectedPublication as unknown as Record<string, unknown>,
                            }
                          : null
                      }
                      unassignedDefault={republishDefault(parseUnassignedAuthor(pipeline))}
                      onOpenTest={openTestResult}
                      onOpenInSetup={openInSetup}
                      onAssignInSetup={() => {
                        setTab('setup')
                        setChosenStep('authors')
                      }}
                      isAuthorAssigned={authors.isAuthorAssigned}
                      onRetryRuns={(runIds) => void republish.retryRuns(runIds, runs.retryRun)}
                      pipelineEnabled={Boolean(pipeline.enabled)}
                      needsPremium={needsPremium}
                      onGoToSetup={() => setTab('setup')}
                      onSetUpKey={() => void republish.perform(pipe.ensureAutomationEnrolled)}
                      home={republishHome}
                      onHome={setRepublishHome}
                      onStart={(sourceUrl) =>
                        republish.create({
                          sourceUrl,
                          publicationSeedUid: pipeline.publicationSeedUid,
                          pipelineId: pipeline.id,
                        })
                      }
                    />
                  ),
                }
              : undefined
          }
          itemsWaiting={authors.heldItemCount}
          steps={steps}
          current={step}
          onStep={setChosenStep}
          note={
            openFix?.row.answer ? (
              <FixNote
                ref={fixNote}
                kind={openFix.row.answer.outcome}
                title={openFix.row.item.title}
                line={answerLine(openFix.row.answer)}
                change={writingAuthors ? null : fixNoteLine({ changed: pageKey !== openFix.from, saved: pageSaved })}
                onBack={() => {
                  setFix(null)
                  setChosenStep('publish')
                  setFocusOn({ part: 'test' })
                  showTestedItem(openFix.row.item)
                }}
              />
            ) : undefined
          }
          focusRow={openFix?.target.field ? { field: openFix.target.field, token: openFix.token } : null}
          scrollToPost={scrollToPost}
          settings={
            // The test uses the saved settings, so they stay as they are while it runs; its own
            // list and Stop don't wait.
            <fieldset
              disabled={Boolean(supportRefusal) || (testing && step !== 'publish')}
              className="m-0 min-w-0 border-0 p-0"
            >
              {settings}
              {errorLine}
            </fieldset>
          }
          preview={
            <PostPreview
              model={testedModel ?? previewModel}
              answer={testLine && !answerWaits ? { kind: previewAnswer?.outcome ?? null, line: testLine } : null}
              markedField={previewAnswer?.outcome === 'hold' && !answerWaits ? previewAnswer.field : null}
              dimmed={previewAnswer?.outcome === 'skip' && !answerWaits}
              itemXml={itemXml}
              itemTitle={sources.length > 0 ? sampleItemTitle(feedItems[sample.sampleIndex] ?? sources) : ''}
              itemIndex={sample.republishSample ? sample.republishSample.index : sample.sampleIndex}
              itemCount={sample.republishSample ? sample.republishSample.count : itemCount}
              busy={busy}
              onPrev={
                sample.republishSample
                  ? sample.republishSample.count > 1
                    ? () => void sample.stepRepublishSample(-1)
                    : undefined
                  : feedItems.length > 1
                    ? () => void sample.selectSampleIndex((sample.sampleIndex - 1 + feedItems.length) % feedItems.length)
                    : undefined
              }
              onNext={
                sample.republishSample
                  ? sample.republishSample.count > 1
                    ? () => void sample.stepRepublishSample(1)
                    : undefined
                  : feedItems.length > 1
                    ? () => void sample.selectSampleIndex((sample.sampleIndex + 1) % feedItems.length)
                    : undefined
              }
              publicationName={publication.displayName || UNNAMED.Publication}
              publicationAccent={publication.accent}
              publication={publication.selectedPublication}
            />
          }
          items={
            <fieldset disabled={Boolean(supportRefusal)} className="m-0 min-w-0 border-0 p-0">
              {pipeline || runs.runs.length > 0 || pipe.automationActive ? (
                runsSection
              ) : (
                <p className="text-[13px] text-ink-3">Nothing has come through yet. Items appear here once Auto-publish is on.</p>
              )}
              {errorLine}
            </fieldset>
          }
        />
        {dialogs}
      </>
    )
  }

  return (
    <PageContainer className="max-w-4xl">
      {supportSession ? (
        <SupportBanner
          ownerAddress={supportSession.ownerAddress}
          running={supportRunning}
          refusal={supportRefusal}
        />
      ) : null}
      <PageHeader
        title={feedMapTitle({ channelTitle: sample.channelTitle, feedUrl })}
        description={feedMapDescription({
          publicationName: publication.displayName,
          whenActive: isWhenActive(map.publishWhen),
          enabled: Boolean(pipeline?.enabled),
        })}
        actions={more}
      />
      {supportChangedFact(pipeline?.supportChangedAt) ? (
        <p className="mt-1.75 text-[12.5px] text-ink-3">{supportChangedFact(pipeline?.supportChangedAt)}</p>
      ) : null}
      {linkFact ? <p className="mt-1.75 text-[12.5px] text-ink">{linkFact}</p> : null}

      <fieldset disabled={Boolean(supportRefusal)} className="m-0 min-w-0 border-0 p-0">
      <div className="mt-9 space-y-8">
        <FeedSection
          feedUrl={feedUrl}
          onFeedUrlChange={(value) => {
            setFeedUrl(value)
            persistDraft({ feedUrl: value })
          }}
          busy={busy}
          needsPremium={needsPremium}
          onLoadSample={() => void sample.handlePreview()}
          feedItems={feedItems}
          sampleIndex={sample.sampleIndex}
          samplePickerOpen={sample.samplePickerOpen}
          onSamplePickerOpenChange={sample.setSamplePickerOpen}
          onSelectSample={(index) => void sample.selectSampleIndex(index)}
          resolveFacts={sample.resolveFacts}
          linkBack={linkBack}
        >
          {sources.length === 0 && pipeline ? (
            <>
              <p className="mt-2 text-[12.5px] text-ink-3">
                {pipelineStatusLine({ pipeline, statusNote: null, needsPremium })}
                {needsPremium ? '' : ' Load sample to restore the map.'}
              </p>
              {needsPremium ? <div className="mt-2">{premiumNeededFact}</div> : null}
            </>
          ) : null}
        </FeedSection>

        {sources.length > 0 ? (
          <WhenSection
            when={map.publishWhen}
            sources={map.mapperSources}
            disabled={busy}
            onChange={map.handleWhenChange}
          />
        ) : null}

        {feedAnswered ? (
          <PublicationSection
            choice={publication}
            busy={busy}
            supportActive={support.active}
            recordsError={support.active ? support.recordsError : null}
          />
        ) : null}

        {hasPublication && sources.length > 0 ? (
          <MapSection
            sources={map.mapperSources}
            mappings={mappings}
            onChange={map.handleMappingsChange}
            onAutoMap={map.handleHostAutoMap}
            renderRowAccessory={guest.renderRowAccessory}
            renderRowExpansion={guest.renderRowExpansion}
            renderLookup={authors.renderLookup}
          >
            {guest.resolvePreview ? (
              <ResolvePreviewPanel
                preview={guest.resolvePreview}
                onMediaError={guest.onFilePreviewMediaError}
              />
            ) : null}
            {commitRow}
            {pipeline || status.statusNote ? (
              <p className="mt-2 text-[12.5px] text-ink-3" aria-live="polite">
                {pipelineStatusLine({ pipeline, statusNote: status.statusNote, needsPremium })}
              </p>
            ) : null}
          </MapSection>
        ) : null}

        {status.error ? (
          <p className="text-[12.5px] text-danger" role="alert">
            {supportErrorSentence(status.error) ?? status.error}
          </p>
        ) : null}

        {pipeline || runs.runs.length > 0 || pipe.automationActive ? (
          runsSection
        ) : null}
      </div>
      </fieldset>

      {dialogs}
    </PageContainer>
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
