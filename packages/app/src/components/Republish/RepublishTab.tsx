import { useEffect, useMemo, useState, type FC, type ReactNode } from 'react'
import { useItems } from '@seedprotocol/react'
import {
  canonicalHomeOf,
  DEFAULT_PUBLIC_HOST,
  identityPath,
  publicationPath,
  type CanonicalHome,
  type SeedRef,
} from '@permapress/imprint'
import { useBillingSession } from '~/billing/BillingSessionContext'
import ApproveDialog from '~/components/Republish/ApproveDialog'
import FoundStep from '~/components/Republish/FoundStep'
import ProgressView from '~/components/Republish/ProgressView'
import { Button } from '~/components/ui/button'
import { RepublishStart } from '~/components/Republish/RepublishStart'
import RepublishSteps, { STEP_NAMES } from '~/components/Republish/RepublishSteps'
import SiteStep, { type LinkablePage } from '~/components/Republish/SiteStep'
import TestStep from '~/components/Republish/TestStep'
import WhichPostsStep from '~/components/Republish/WhichPostsStep'
import { useFeature } from '~/helpers/features'
import { fetchHandles } from '~/helpers/handlesApi'
import { liveHandles } from '~/helpers/handles'
import { publicHostOrigin } from '~/helpers/publicHost'
import type { ApprovalBatch, Candidate, Migration, TestResult } from '~/helpers/republishApi'
import { HOLD_UNASSIGNED, parseUnassignedAuthor, type UnassignedAuthor } from '~/helpers/unassignedAuthor'
import {
  blockerFact,
  isInspected,
  isLinked,
  needsYouRuns,
  sameTitleFacts,
  stepSummaries,
  tabMode,
  type StepKey,
} from '~/helpers/republishView'
import { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'
import type { UseRepublish } from '~/hooks/useRepublish'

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
  retryingRunId?: number | null
  onRetryRun?: (runId: number) => void
  pipelineEnabled?: boolean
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

/**
 * The pages the link-back check accepts (UX §1): the wallet's published identities, this
 * publication, and a handle that opens either. A page that isn't published isn't offered.
 */
function useLinkablePages(publication: SeedRef | null | undefined, publicationName: string): LinkablePage[] {
  const identities = useOwnedIdentityRows()
  const handlesOn = useFeature('handles')
  const { ensureSession } = useBillingSession()
  const [handles, setHandles] = useState<{ handle: string; seedUid: string }[]>([])
  useEffect(() => {
    if (!handlesOn) return
    let alive = true
    void (async () => {
      const token = await ensureSession()
      if (!token) return
      const list = await fetchHandles(token).catch(() => null)
      if (alive && list) setHandles(liveHandles(list))
    })()
    return () => {
      alive = false
    }
  }, [ensureSession, handlesOn])

  return useMemo(() => {
    const published = identities.rows.filter((row) => row.seedUid)
    const uids = new Set<string>([...published.map((row) => row.seedUid!), ...(publication ? [publication.seedUid] : [])])
    const pages: LinkablePage[] = handles
      .filter((h) => uids.has(h.seedUid))
      .map((h) => ({ key: `@${h.handle}`, label: '', url: `${HOST}/@${h.handle}` }))
    if (publication) {
      pages.push({ key: publication.seedUid, label: publicationName, url: `${HOST}${publicationPath(publication)}` })
    }
    for (const row of published) {
      const owned = identities.owned.find((o) => o.seedUid === row.seedUid)
      pages.push({
        key: row.seedUid!,
        label: owned?.name ?? '',
        url: `${HOST}${identityPath({ seedUid: row.seedUid!, data: row as unknown as Record<string, unknown> })}`,
      })
    }
    return pages
  }, [handles, identities, publication, publicationName])
}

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
  retryingRunId = null,
  onRetryRun,
  pipelineEnabled = true,
  onGoToSetup,
  onSetUpKey,
}) => {
  const pages = useLinkablePages(publication, publicationName)
  const identities = useOwnedIdentityRows()
  const sameTitles = useSameTitles(r.candidates)
  const [chosen, setChosen] = useState<StepKey | null>(null)
  const m = r.migration
  const summaries = useMemo(() => (m ? stepSummaries(m, r.tests) : null), [m, r.tests])
  const selected = useMemo(() => new Set(r.candidates.filter((c) => c.selected).map((c) => c.id)), [r.candidates])

  // The batch (call 4) names the count, the limit and what blocks the verb: read it once the site
  // is linked and read, and again after each saved change.
  const [batch, setBatch] = useState<ApprovalBatch | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const selectedCount = m?.selectionCounts.selected ?? 0
  const peekApproval = r.peekApproval
  // What the title step published, per Re-publish: closing and reopening the confirm, or a declined
  // signature, doesn't publish the title again (review focus 5).
  const [titlePublished, setTitlePublished] = useState<{ id: number; home: CanonicalHome } | null>(null)
  const publishedHome = m && titlePublished?.id === m.id ? titlePublished.home : null
  const titleHome = publishedHome ?? canonicalHomeOf(publication?.data)
  const ready = m != null && isLinked(m) && isInspected(m) && m.status !== 'cancelled' && m.status !== 'failed'
  const testsKey = r.tests.length
  useEffect(() => {
    if (!ready || r.selectionSaving) return
    let alive = true
    // A read the session can't make (the account changed) keeps the batch shown.
    peekApproval()
      .then((next) => alive && next && setBatch(next))
      .catch(() => alive && setBatch(null))
    return () => {
      alive = false
    }
  }, [ready, peekApproval, r.selectionSaving, selectedCount, testsKey, m?.approvedCount, m?.status])
  const remaining = batch?.limits.remaining ?? null

  if (r.loading && !m) {
    return <p className="px-6 py-10 text-[13px] text-ink-3">Opening the Re-publish…</p>
  }
  const mode = tabMode(m)
  if (mode === 'start' || !m || !summaries) {
    return onStart ? (
      <RepublishStart feedSite={feedSite} onStart={onStart} busy={r.busy} />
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
          disabled={r.busy || Boolean(fact) || verbCount === 0}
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

  if (mode === 'progress' && !settingsOpen) {
    const waiting = needsYouRuns(r.candidates)
    return (
      <div className="mx-auto w-full max-w-4xl px-6 py-8">
        <ProgressView
          m={m}
          candidates={r.candidates}
          publicationName={publicationName}
          publicationUrl={publication ? `${HOST}${publicationPath(publication)}` : null}
          waiting={waiting}
          busy={r.busy}
          retryingRunId={retryingRunId}
          onRetry={(runId) => onRetryRun?.(runId)}
          onDecide={() => onAssignInSetup?.()}
          pause={r.pause}
          resume={r.resume}
          cancel={r.cancel}
          onSettings={() => setSettingsOpen(true)}
          onStartNew={onStart ? () => void onStart(m.sourceUrl) : undefined}
          pipelineEnabled={pipelineEnabled}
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

  const want = chosen ?? firstStep(m)
  const step = summaries[want].open ? want : firstStep(m)

  const pick = (candidateId: number, on: boolean) => {
    const ids = new Set(selected)
    if (on) ids.add(candidateId)
    else ids.delete(candidateId)
    r.setSelection({ mode: 'manual', picked: [...ids] })
  }

  const unassigned: UnassignedAuthor = m.unassignedAuthor
    ? parseUnassignedAuthor({
        unassignedAuthor: m.unassignedAuthor,
        unassignedAuthorRef: m.unassignedAuthorRef,
        unassignedAuthorName: m.unassignedAuthorName,
      })
    : unassignedDefault

  let body: ReactNode = null
  if (step === 'site') body = <SiteStep m={m} pages={pages} busy={r.busy} onCheck={() => void r.verify().catch(() => undefined)} />
  else if (step === 'found')
    body = (
      <FoundStep
        m={m}
        candidates={r.candidates}
        publicationName={publicationName}
        busy={r.busy}
        selected={selected}
        onPick={pick}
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
        onSelection={r.setSelection}
        unassigned={unassigned}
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
      {verb || mode === 'progress' ? (
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-line px-6 py-2.5">
          {mode === 'progress' ? (
            <Button type="button" variant="outline" size="sm" className="mr-auto" onClick={() => setSettingsOpen(false)}>
              Back to progress
            </Button>
          ) : null}
          {verb}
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
