import { useMemo, type FC } from 'react'
import { UNNAMED } from '@permapress/imprint'
import type { FeedMapLayoutProps } from '~/components/Feed/feedMapLayout'
import FeedSection from '~/components/Feed/FeedSection'
import MapSection from '~/components/Feed/MapSection'
import PublicationSection from '~/components/Feed/PublicationSection'
import FixNote from '~/components/Feed/setup/FixNote'
import PostPreview from '~/components/Feed/setup/PostPreview'
import SetupLayout from '~/components/Feed/setup/SetupLayout'
import TestResults from '~/components/Feed/setup/TestResults'
import WhichItemsStep from '~/components/Feed/setup/WhichItemsStep'
import SupportBanner from '~/components/Feed/SupportBanner'
import { siteOfFeed } from '~/components/Republish/RepublishStart'
import RepublishTab from '~/components/Republish/RepublishTab'
import { underlineActionClass } from '~/components/ui/button'
import { feedTestSettingsKey } from '~/helpers/feedMapDraft'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import { composeSamplePreview } from '~/helpers/feedMapSamplePreview'
import { feedMapSteps, firstFeedMapStep } from '~/helpers/feedMapSteps'
import { itemXmlFromFeed } from '~/helpers/feedMapTestPlan'
import { isWhenActive } from '~/helpers/feedMapWhen'
import { feedMapTitle, pipelineStatusLine, supportChangedFact } from '~/helpers/feedPipelineFacts'
import {
  answerLine,
  feedItemKey,
  fixNoteLine,
  indexOfItem,
  previewLine,
  testHeading,
  type FeedTestItem,
  type FeedTestSettings,
} from '~/helpers/feedTest'
import { tabLabel } from '~/helpers/republishView'
import { testedPreview } from '~/helpers/testedPreview'
import { parseUnassignedAuthor, republishDefault } from '~/helpers/unassignedAuthor'
import type { useFeedTest } from '~/hooks/useFeedTest'
import type { OwnedIdentity } from '~/hooks/useOwnedIdentityRows'
import type { useRepublishSetup } from '~/hooks/useRepublishSetup'
import type { useSetupNav } from '~/hooks/useSetupNav'
import type { useTestFix } from '~/hooks/useTestFix'
import { cn } from '~/lib/utils'
import { supportErrorSentence } from '~/support/supportCopy'

type Props = FeedMapLayoutProps & {
  nav: ReturnType<typeof useSetupNav>
  republishOn: boolean
  republishSetup: ReturnType<typeof useRepublishSetup>
  /** Whether the feed's site links back (0345); null while nobody has said. */
  linked: boolean | null
  /** Nothing on the page is waiting for Save. */
  pageSaved: boolean
  ownedIdentities: OwnedIdentity[]
  /** Run test over the feed, whose answers show in the Publish step and over the post. */
  test: {
    feedTest: ReturnType<typeof useFeedTest>
    /** The page's settings and the saved ones; null before the first Save. */
    settings: FeedTestSettings | null
    pageSettings: FeedTestSettings['page']
    fix: ReturnType<typeof useTestFix>
    /** Why the previewed post can't be tested here. */
    hold: string | null
    canRun: boolean
    run: () => void
  }
}

/**
 * The feed map as Setup, Items and Re-publish (0298), behind `auto-publish-redesign`: works out
 * the steps, draws the open one's settings, and puts the post beside them. SetupLayout is the frame.
 */
const FeedMapSetup: FC<Props> = ({
  support,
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
  nav: { tab, setTab, chosenStep, setChosenStep },
  republishOn,
  republishSetup,
  linked,
  pageSaved,
  ownedIdentities,
  test,
}) => {
  const { busy } = status
  const { sources, feedItems, feedUrl, setFeedUrl } = sample
  const { mappings } = map
  const { hasPublication } = publication
  const { pipeline } = pipe
  const { republish, feedless } = republishSetup
  const { feedTest, fix: testFix } = test
  const testing = feedTest.running

  // The post the map makes from the sample item, as the guest composes it; it follows the map.
  const previewModel = useMemo(
    () => (sample.sources.length > 0 ? composeSamplePreview(sample.sources, map.mappings) : null),
    [map.mappings, sample.sources],
  )
  // A Re-publish's post isn't in the feed, so no row of a feed test is about it.
  const loadedKeys = useMemo(
    () => (sample.republishSample ? [] : sample.feedItems.map((item, index) => feedItemKey(item, index))),
    [sample.feedItems, sample.republishSample],
  )
  const previewKey = loadedKeys[sample.sampleIndex] ?? null
  // Turned on, or without Premium, there is no Run test for the answers to belong to.
  const shownTest = pipeline?.enabled || needsPremium ? null : feedTest.test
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
            identities: ownedIdentities,
          })
        : null,
    [ownedIdentities, map.mappings, sample.feedItems, sample.sampleIndex, testedBag],
  )
  // Without a bag the post is the sample's, and until it loads that is the last item's.
  const answerWaits = sample.switching && !testedModel
  const itemXml = useMemo(
    () => itemXmlFromFeed(sample.feedXml, sample.sampleIndex),
    [sample.feedXml, sample.sampleIndex],
  )
  const pageKey = useMemo(() => feedTestSettingsKey(test.pageSettings, map.uidSwaps), [map.uidSwaps, test.pageSettings])
  const showTestedItem = (item: FeedTestItem) => {
    const index = sample.republishSample ? -1 : indexOfItem(sample.feedItems, item)
    if (index !== -1) void sample.selectSampleIndex(index)
  }

  const errorLine = status.error ? (
    <p className="mt-4 text-[12.5px] text-danger" role="alert">
      {supportErrorSentence(status.error) ?? status.error}
    </p>
  ) : null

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
  const openFix = testFix.fix?.target.step === step ? testFix.fix : null
  // An author's entry is on the page before the server has it (0185); until then a test would miss it.
  const writingAuthors =
    pageSaved && test.settings !== null && feedTestSettingsKey(test.settings.saved, map.uidSwaps) !== pageKey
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
          sample.loadSoon(value)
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
        recordsError={support.recordsError}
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
        {pipeline && !pipeline.enabled && !needsPremium && (shownTest || !test.hold) ? (
          <div className="mt-6">
            <TestResults
              headingRef={testFix.testHeadingRef}
              test={shownTest}
              stale={feedTest.stale}
              saved={pageSaved}
              openKey={previewKey}
              loadedKeys={new Set(loadedKeys)}
              selectDisabled={busy}
              canRun={test.canRun && !busy && !testing && !test.hold}
              onSelect={(key) => {
                const row = shownTest?.rows.find((r) => r.item.key === key)
                if (!row) return
                showTestedItem(row.item)
                testFix.showPost()
              }}
              onFix={(row, target) => {
                testFix.open(row, target, pageKey)
                setChosenStep(target.step)
                testFix.moveFocus('note')
              }}
              onTestAgain={(key) => {
                testFix.moveFocus('test')
                void feedTest.testAgain(key)
              }}
              onRun={() => {
                testFix.moveFocus('test')
                test.run()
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
          support.session ? (
            <SupportBanner ownerAddress={support.session.ownerAddress} running={support.running} refusal={support.refusal} />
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
                    onOpenTest={republishSetup.openTestResult}
                    onOpenInSetup={republishSetup.openInSetup}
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
                    home={republishSetup.home}
                    onHome={republishSetup.setHome}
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
              ref={testFix.noteRef}
              kind={openFix.row.answer.outcome}
              title={openFix.row.item.title}
              line={answerLine(openFix.row.answer)}
              change={writingAuthors ? null : fixNoteLine({ changed: pageKey !== openFix.from, saved: pageSaved })}
              onBack={() => {
                testFix.close()
                setChosenStep('publish')
                testFix.moveFocus('test')
                showTestedItem(openFix.row.item)
              }}
            />
          ) : undefined
        }
        focusRow={openFix?.target.field ? { field: openFix.target.field, token: openFix.token } : null}
        scrollToPost={testFix.scrollToPost}
        settings={
          // The test uses the saved settings, so they stay as they are while it runs; its own
          // list and Stop don't wait.
          <fieldset
            disabled={Boolean(support.refusal) || (testing && step !== 'publish')}
            className="m-0 min-w-0 border-0 p-0"
          >
            {settings}
            {errorLine}
            {republishSetup.retrySample ? (
              <button
                type="button"
                className={cn(underlineActionClass, 'mt-2 text-[12.5px]')}
                disabled={busy}
                onClick={republishSetup.retrySample}
              >
                Try again
              </button>
            ) : null}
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
          <fieldset disabled={Boolean(support.refusal)} className="m-0 min-w-0 border-0 p-0">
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

export default FeedMapSetup
