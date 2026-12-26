import { useEffect, useMemo, useState, type FC, type ReactNode } from 'react'
import { useItems } from '@seedprotocol/react'
import {
  canonicalHomeOf,
  DEFAULT_PUBLIC_HOST,
  publicationPath,
  type CanonicalHome,
  type SeedRef,
} from '@permapress/imprint'
import ApproveDialog from '~/components/Republish/ApproveDialog'
import FoundStep from '~/components/Republish/FoundStep'
import ProgressView from '~/components/Republish/ProgressView'
import { Button } from '~/components/ui/button'
import RepublishLapsed, { RepublishNeedsPremium } from '~/components/Republish/RepublishLapsed'
import RepublishMore, { useCancelRepublish } from '~/components/Republish/RepublishMore'
import { RepublishStart } from '~/components/Republish/RepublishStart'
import RepublishSteps, { STEP_NAMES } from '~/components/Republish/RepublishSteps'
import SiteStep from '~/components/Republish/SiteStep'
import TestStep from '~/components/Republish/TestStep'
import WhichPostsStep from '~/components/Republish/WhichPostsStep'
import { publicHostOrigin } from '~/helpers/publicHost'
import type { ApprovalBatch, Candidate, Migration, TestResult } from '~/helpers/republishApi'
import { HOLD_UNASSIGNED, type UnassignedAuthor } from '~/helpers/unassignedAuthor'
import {
  blockerFact,
  isInspected,
  isLinked,
  isUnfinished,
  needsYouRuns,
  sameTitleFacts,
  statusLine,
  stepSummaries,
  tabMode,
  type StepKey,
} from '~/helpers/republishView'
import { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'
import type { UseRepublish } from '~/hooks/useRepublish'
import { useRepublishSelection } from '~/hooks/useRepublishSelection'

type Props = {
  r: UseRepublish
  /** The feed's site, prefilled in the Site field. */
  feedSite: string
  /** Absent on a Re-publish's own page: it was created with its publication. */
  onStart?: (sourceUrl: string) => Promise<unknown>
  publicationName: string
  /** The Re-publish's publication as a sealed seed, for its page in the link-back list. */
  publication?: SeedRef | null
  /** The pipeline's rule for a name with no entry, which a Re-publish starts from (call 2). */
  unassignedDefault?: UnassignedAuthor
  /** Setup's ways in, where the page has Setup. */
  onOpenTest?: (result: TestResult) => void
  onOpenInSetup?: (candidateId: number) => void
  onAssignInSetup?: () => void
  /** Home for these posts, held by the page for the approval confirm. */
  home: CanonicalHome
  onHome: (home: CanonicalHome) => void
  onRetryRuns?: (runIds: number[]) => void
  /** A held name with an entry now: its post offers Try again (0248). */
  isAuthorAssigned?: (name: string) => boolean
  pipelineEnabled?: boolean
  /** The API refuses every write but Cancel, so the tab draws no other (principle 15, 0333). */
  needsPremium?: boolean
  onGoToSetup?: () => void
  onSetUpKey?: () => void
}

type PostRow = { title?: string; datePublished?: string | null; seedUid?: string }

/** P8: the author's own Posts, to say when a found post has the same title as one. */
function useSameTitles(candidates: Candidate[]) {
  const { items } = useItems({ modelName: 'Post', includeEas: true, addressFilter: 'owned' })
  return useMemo(() => {
    const posts = ((items ?? []) as unknown as PostRow[]).map((p) => ({
      title: p.title ?? '',
      datePublished: p.datePublished ?? null,
      published: Boolean(p.seedUid),
    }))
    return sameTitleFacts(candidates, posts)
  }, [candidates, items])
}

const HOST = publicHostOrigin ?? `https://${DEFAULT_PUBLIC_HOST}`

/** The step the tab opens on: the first one waiting on the author or the server. */
function firstStep(m: Migration): StepKey {
  if (!isLinked(m)) return 'site'
  if (!isInspected(m)) return 'found'
  return 'which'
}

/**
 * The Re-publish tab (UX steps 1–6): the first visit's lead, then 0298's layout before the first
 * approval (steps, the current step, the post), then the progress view. Everything it prints is
 * computed in `republishView`.
 */
const RepublishTab: FC<Props> = ({
  r,
  feedSite,
  onStart,
  publicationName,
  publication,
  unassignedDefault = HOLD_UNASSIGNED,
  onOpenTest,
  onOpenInSetup,
  onAssignInSetup,
  home,
  onHome,
  onRetryRuns,
  isAuthorAssigned,
  pipelineEnabled = true,
  needsPremium = false,
  onGoToSetup,
  onSetUpKey,
}) => {
  const identities = useOwnedIdentityRows()
  const sameTitles = useSameTitles(r.candidates)
  const [chosen, setChosen] = useState<StepKey | null>(null)
  const m = r.migration
  const summaries = useMemo(() => (m ? stepSummaries(m, r.tests) : null), [m, r.tests])
  const selection = useRepublishSelection({
    m,
    candidates: r.candidates,
    save: r.saveSelection,
    unassignedDefault,
  })

  // The batch (call 4) names the count, the limit and what blocks the verb: read it once the site
  // is linked and read, and again after each saved change.
  const [batch, setBatch] = useState<ApprovalBatch | null>(null)
  const [confirming, setConfirming] = useState(false)
  const { cancelling, onCancel } = useCancelRepublish(m, r.cancel)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const selectedCount = m?.selectionCounts.selected ?? 0
  const peekApproval = r.peekApproval
  // What the title step published, per Re-publish: closing and reopening the confirm, or a declined
  // signature, doesn't publish the title again (review focus 5).
  const [titlePublished, setTitlePublished] = useState<{ id: number; home: CanonicalHome } | null>(null)
  const publishedHome = m && titlePublished?.id === m.id ? titlePublished.home : null
  const titleHome = publishedHome ?? canonicalHomeOf(publication?.data)
  const ready =
    !needsPremium && m != null && isLinked(m) && isInspected(m) && m.status !== 'cancelled' && m.status !== 'failed'
  const testsKey = r.tests.length
  useEffect(() => {
    if (!ready || selection.saving) return
    let alive = true
    // A read the session can't make (the account changed) keeps the batch shown.
    peekApproval()
      .then((next) => alive && next && setBatch(next))
      .catch(() => alive && setBatch(null))
    return () => {
      alive = false
    }
  }, [ready, peekApproval, selection.saving, selectedCount, testsKey, m?.approvedCount, m?.status])
  const remaining = batch?.limits.remaining ?? null

  if (r.loading && !m) {
    return <p className="px-6 py-10 text-[13px] text-ink-3">Opening the Re-publish…</p>
  }
  const mode = tabMode(m)
  if (mode === 'start' || !m || !summaries) {
    const endedFact = m ? statusLine(m, new Date()).line : undefined
    if (needsPremium) {
      return (
        <div className="mx-auto w-full max-w-2xl space-y-2 px-6 py-10">
          {endedFact ? <p className="m-0 text-[13.5px] font-semibold text-ink">{endedFact}</p> : null}
          {r.error ? (
            <p className="m-0 text-[12.5px] text-ink-2" role="alert">
              {r.error}
            </p>
          ) : null}
          <RepublishNeedsPremium />
        </div>
      )
    }
    return onStart ? (
      <RepublishStart feedSite={feedSite || (m?.site ?? '')} onStart={onStart} busy={r.busy} endedFact={endedFact} />
    ) : endedFact ? (
      <p className="px-6 py-10 text-[13.5px] font-semibold text-ink">{endedFact}</p>
    ) : (
      <p className="px-6 py-10 text-[13px] text-ink-3" role="alert">
        {r.error ?? 'This Re-publish isn’t there any more.'}
      </p>
    )
  }
  // The head's one --press verb (UX §5), and its fact while the server names a blocker.
  const fact = batch ? blockerFact(batch, m) : null
  const verbCount = batch?.count ?? 0
  const verb =
    batch && ready && (verbCount > 0 || fact) ? (
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {fact ? (
          <p id="republish-verb-fact" className="m-0 text-[12.5px] text-ink-3">
            {fact}
          </p>
        ) : null}
        <Button
          type="button"
          size="verb"
          disabled={r.busy || cancelling || selection.saving || Boolean(fact) || verbCount === 0}
          aria-describedby={fact ? 'republish-verb-fact' : undefined}
          onClick={() => setConfirming(true)}
        >
          {batch.blockers.includes('grant_inactive')
            ? 'Set up and publish'
            : `Publish ${verbCount === 1 ? '1 post' : `${verbCount} posts`}`}
        </Button>
      </div>
    ) : null
  const confirm =
    batch && confirming ? (
      <ApproveDialog
        open
        onOpenChange={(open) => {
          if (!open) setConfirming(false)
        }}
        m={m}
        batch={batch}
        candidates={r.candidates}
        publicationName={publicationName}
        publication={publication ?? null}
        home={home}
        titleHome={canonicalHomeOf(publication?.data)}
        titlePublished={publishedHome}
        onTitlePublished={(published) => setTitlePublished({ id: m.id, home: published })}
        wallet={r.wallet}
        readApproval={r.readApproval}
        peekApproval={peekApproval}
        approve={r.approve}
        onApproved={() => {
          setConfirming(false)
          setSettingsOpen(false)
        }}
      />
    ) : null

  if (mode === 'progress' && (needsPremium || !settingsOpen)) {
    const waiting = needsYouRuns(r.candidates)
    return (
      <div className="mx-auto w-full max-w-4xl px-6 py-8">
        <ProgressView
          m={m}
          candidates={r.candidates}
          publicationName={publicationName}
          publicationUrl={publication ? `${HOST}${publicationPath(publication)}` : null}
          waiting={waiting}
          isAuthorAssigned={isAuthorAssigned}
          holding={unassignedDefault.mode === 'hold'}
          busy={r.busy}
          retryingRunId={r.retryingRunId}
          onRetry={(runIds) => onRetryRuns?.(runIds)}
          onDecide={() => onAssignInSetup?.()}
          pause={r.pause}
          resume={r.resume}
          cancelling={cancelling}
          onCancel={onCancel}
          onSettings={() => setSettingsOpen(true)}
          onStartNew={onStart ? () => void onStart(m.sourceUrl) : undefined}
          pipelineEnabled={pipelineEnabled}
          needsPremium={needsPremium}
          onGoToSetup={onGoToSetup}
          onSetUpKey={onSetUpKey}
        />
        {r.error ? (
          <p className="mt-4 text-[12.5px] text-ink-2" role="alert">
            {r.error}
          </p>
        ) : null}
      </div>
    )
  }

  if (needsPremium) {
    return <RepublishLapsed m={m} summaries={summaries} busy={r.busy} cancelling={cancelling} onCancel={onCancel} error={r.error} />
  }

  const want = chosen ?? firstStep(m)
  const step = summaries[want].open ? want : firstStep(m)

  let body: ReactNode = null
  if (step === 'site')
    body = (
      <SiteStep
        m={m}
        identities={identities}
        publication={publication}
        publicationName={publicationName}
        busy={r.busy}
        onCheck={() => void r.verify().catch(() => undefined)}
      />
    )
  else if (step === 'found')
    body = (
      <FoundStep
        m={m}
        candidates={r.candidates}
        publicationName={publicationName}
        busy={r.busy}
        selected={selection.selected}
        onPick={(id, on) => selection.tick([id], on)}
        onAddSources={r.addSources}
        onRetry={() => void r.verify().catch(() => undefined)}
      />
    )
  else if (step === 'which')
    body = (
      <WhichPostsStep
        m={m}
        candidates={r.candidates}
        publicationName={publicationName}
        busy={r.busy}
        selection={selection}
        identities={identities.owned}
        remaining={remaining}
        home={home}
        titleHome={titleHome}
        onHome={onHome}
        sameTitles={sameTitles}
        onAssignInSetup={onAssignInSetup ?? (() => undefined)}
      />
    )
  else if (step === 'test')
    body = (
      <TestStep
        candidates={r.candidates}
        tests={r.tests}
        busy={r.busy}
        onTest={r.test}
        onOpen={onOpenTest}
        onOpenInSetup={onOpenInSetup}
      />
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {verb || mode === 'progress' || isUnfinished(m) ? (
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-line px-6 py-2.5">
          {mode === 'progress' ? (
            <Button type="button" variant="outline" size="sm" className="mr-auto" onClick={() => setSettingsOpen(false)}>
              Back to progress
            </Button>
          ) : null}
          {cancelling ? <p className="m-0 text-[12.5px] text-ink-3">Cancelling…</p> : null}
          {verb}
          {isUnfinished(m) ? <RepublishMore disabled={r.busy || cancelling} onCancel={onCancel} /> : null}
        </div>
      ) : null}
      {confirm}
    <div className="flex min-h-0 flex-1 flex-wrap">
      <RepublishSteps summaries={summaries} current={step} onStep={setChosen} />
      <section
        aria-label={STEP_NAMES[step]}
        className="w-full min-w-0 shrink-0 border-b border-line bg-paper lg:w-[min(36rem,46vw)] lg:border-b-0 lg:border-r"
      >
        <h2 className="px-6 pt-6 text-[21px] font-bold tracking-tight text-ink">{STEP_NAMES[step]}</h2>
        <div className="px-6 pb-8 pt-5">
          {body}
          {r.error ? (
            <p className="mt-4 text-[12.5px] text-ink-2" role="alert">
              {r.error}
            </p>
          ) : null}
        </div>
      </section>
      <div className="flex min-h-[32rem] min-w-0 flex-1 basis-[28rem] flex-col" />
    </div>
    </div>
  )
}

export default RepublishTab
