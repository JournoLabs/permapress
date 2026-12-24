import type { FC } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { shortenHex } from '@permapress/imprint'
import { Button, inkVerbClass } from '~/components/ui/button'
import { Seal } from '~/components/imprint'
import SectionLabel from '~/components/imprint/SectionLabel'
import { AuthorSlots } from '~/components/Feed/AuthorSlots'
import type { OwnedIdentity } from '~/hooks/useOwnedIdentityRows'
import { dayjs } from '~/helpers'
import type { FeedItemRunResponse, FeedPipelineResponse } from '~/helpers/autoPublishApi'
import {
  checkAgainFact,
  itemsRuns,
  nextCheckAt,
  queuePlaces,
  runPageUrl,
  runRowState,
  runsEmptyCopy,
  type RunRepublish,
} from '~/helpers/feedRunRows'
import { createIdentity } from '~/helpers/createIdentity'
import { suggestIdentityFor } from '~/helpers/feedMapLookup'
import { sourceLabel } from '~/helpers/feedMapSources'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { publicHostOrigin } from '~/helpers/publicHost'
import { cn } from '~/lib/utils'

type Props = {
  runs: FeedItemRunResponse[]
  pipeline: FeedPipelineResponse | null
  /** The pipeline's Re-publishes, which their own runs answer to; empty until read. */
  republishes: readonly (RunRepublish & { id: number })[]
  /** Unpublished time by seed uid, for sealed runs (useRevokedSeeds). */
  revokedRuns: ReadonlyMap<string, number>
  /** A sealed run that arrived after the list loaded; its View page link fades in. */
  runArrived: (runId: number) => boolean
  checking: boolean
  retryingRunId: number | null
  cancellingRunId: number | null
  onCheckNow: () => void
  onRetry: (runId: number) => void
  /** The owner, or support with Turn on and an active grant (0250). */
  mayRetry: boolean
  onCancel: (runId: number) => void
  /** A held name with an entry now: its rows offer Try again, not Assign (0248). */
  isAuthorAssigned: (name: string) => boolean
  busy: boolean
  needsPremium: boolean
  supportActive: boolean
  hasPublication: boolean
  publicationSeedUid: string
  automationActive: boolean
  onDisconnect: () => void
  /** A Turn on is enrolling the key Disconnect would remove (0262). */
  disconnectHold: string | null
  assigningRunId: number | null
  onAssigningRunIdChange: (runId: number | null) => void
  /** The authors edge's source, named under a held run's name. */
  authorsSourceId?: string
  identities: OwnedIdentity[]
  /** `ref` null creates an identity for the name (absent in support mode, 0219). */
  /** Every person the held name credits, in byline order (0244). */
  onAssign: (name: string, refs: string[]) => void
}

/** Runs (0139, 0153, 0182, 0184, 0248): one row per feed item, Check now, Try again, Assign, Cancel. */
const RunsSection: FC<Props> = ({
  runs,
  pipeline,
  republishes,
  revokedRuns,
  runArrived,
  checking,
  retryingRunId,
  cancellingRunId,
  onCheckNow,
  onRetry,
  mayRetry,
  onCancel,
  isAuthorAssigned,
  busy,
  needsPremium,
  supportActive,
  hasPublication,
  publicationSeedUid,
  automationActive,
  onDisconnect,
  disconnectHold,
  assigningRunId,
  onAssigningRunIdChange,
  authorsSourceId,
  identities,
  onAssign,
}) => {
  // Re-evaluated on each render; the 15 s Runs refresh re-renders while on.
  const checkBlockedUntil = pipeline?.enabled ? nextCheckAt(pipeline) : null
  const places = queuePlaces(runs)
  const holding = (pipeline?.unassignedAuthor ?? 'hold') === 'hold'
  // A Re-publish's runs are listed on its tab; here only those waiting on the author (plan 4).
  const { needsYou } = itemsRuns(runs)
  const waiting = new Set(needsYou.map((run) => run.id))
  const listed = runs.filter((run) => run.migrationId == null || waiting.has(run.id))
  return (
  <section>
    <SectionLabel
      aside={
        // Check now needs Premium (principle 15), and is the owner's (0219).
        pipeline?.enabled && !needsPremium && !supportActive ? (
          <div className="flex items-center gap-2.5">
            {checkBlockedUntil ? (
              <p id="feed-check-again" className="text-[12.5px] text-ink-3">
                {checkAgainFact(checkBlockedUntil)}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || checking || Boolean(checkBlockedUntil)}
              onClick={() => onCheckNow()}
              aria-busy={checking}
              aria-describedby={checkBlockedUntil ? 'feed-check-again' : undefined}
            >
              {checking ? 'Checking…' : 'Check now'}
            </Button>
          </div>
        ) : undefined
      }
    >
      Runs
    </SectionLabel>
    {listed.length === 0 ? (
      <p className="text-[12.5px] text-ink-3">
        {runsEmptyCopy({
          pipelineEnabled: Boolean(pipeline?.enabled),
          hasPublication,
          hasPublicationUid: Boolean(publicationSeedUid),
          canWrite: !needsPremium,
        })}
      </p>
    ) : (
      <ul className="m-0 list-none p-0">
        {listed.map((run, index) => {
          const row = runRowState(run, Boolean(pipeline?.enabled), {
            queuePlace: places.get(run.id),
            isAssigned: isAuthorAssigned,
            holding,
            republish: republishes.find((r) => r.id === run.migrationId),
          })
          const cancelling = cancellingRunId === run.id
          const retrying = retryingRunId === run.id
          const unpublishedAt = run.seedUid ? revokedRuns.get(run.seedUid) : undefined
          const pageUrl = runPageUrl(run, publicHostOrigin, unpublishedAt != null)
          const pageArrived = runArrived(run.id)
          const assigning = assigningRunId === run.id && row.heldAuthor
          return (
            <li
              key={run.id}
              className={`flex flex-wrap items-start gap-3 py-2.5 ${index === 0 ? 'border-t border-rule' : ''} border-b border-rule`}
            >
              {/* One 15px slot: a spinner while working, the seal once published (0153). */}
              <span className="mt-0.5 flex size-[15px] shrink-0 items-center justify-center" aria-hidden>
                {row.kind === 'active' || retrying ? (
                  <span className="size-3 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none" />
                ) : row.kind === 'published' ? (
                  <Seal size={15} />
                ) : null}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {row.eyebrow ? (
                  <span className="text-[11.5px] font-semibold tracking-tight text-ink-3">{row.eyebrow}</span>
                ) : null}
                <span className="text-sm font-bold tracking-tight text-ink">
                  {run.itemTitle || run.itemKey}
                </span>
                <span className="text-[12.5px] tracking-tight text-ink-3">
                  <span
                    className={
                      row.kind === 'failed' || row.kind === 'held'
                        ? 'font-bold text-ink'
                        : row.kind === 'published' || row.kind === 'active' || row.kind === 'queued'
                          ? 'font-semibold text-ink-2'
                          : undefined
                    }
                  >
                    {retrying ? 'Trying again…' : row.label}
                  </span>
                  {row.detail && !retrying ? ` — ${row.detail}` : ''}
                  {row.kind === 'published' && run.seedUid ? (
                    <span className="font-mono"> · {shortenHex(run.seedUid)}</span>
                  ) : null}
                  {' · '}
                  {unpublishedAt != null
                    ? `Unpublished ${dayjs.unix(unpublishedAt).format('D MMM YYYY')} · `
                    : ''}
                  {new Date(run.createdAt).toLocaleString()}
                  {row.retryFact ? ` · ${row.retryFact}` : ''}
                </span>
              </div>
              {/* The right column's one action: the live page once published (0182). */}
              {pageUrl ? (
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View page: ${run.itemTitle || run.itemKey} (opens in a new tab)`}
                  onClick={(e) => {
                    e.preventDefault()
                    void openExternalUrl(pageUrl)
                  }}
                  className={`${pageArrived ? 'imprint-fade-in ' : ''}shrink-0 self-center whitespace-nowrap px-0.5 py-1 text-[12.5px] font-semibold text-ink-2 underline-offset-[3px] hover:text-ink hover:underline focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
                >
                  View page
                  <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden />
                </a>
              ) : null}
              {/* Queued and not started: Cancel needs no Premium, it publishes nothing (0248). */}
              {row.canCancel && !supportActive ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy || cancelling}
                  aria-busy={cancelling}
                  onClick={() => onCancel(run.id)}
                  className="shrink-0"
                >
                  {cancelling ? 'Cancelling…' : 'Cancel'}
                </Button>
              ) : null}
              {row.canRetry && !needsPremium && mayRetry ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy || retrying}
                  onClick={() => onRetry(run.id)}
                  className="shrink-0"
                >
                  Try again
                </Button>
              ) : null}
              {/* Held for a name nobody assigned: the column's one action is Assign (0184). */}
              {row.heldAuthor && !needsPremium ? (
                assigning ? (
                  <button
                    type="button"
                    className="shrink-0 self-center text-[12.5px] font-semibold text-ink-3 hover:text-ink"
                    onClick={() => onAssigningRunIdChange(null)}
                  >
                    Cancel
                  </button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => onAssigningRunIdChange(run.id)}
                    className="shrink-0"
                  >
                    Assign
                  </Button>
                )
              ) : null}
              {assigning && row.heldAuthor ? (
                <div className="ml-[27px] grid w-full max-w-xl grid-cols-1 items-center gap-x-3 gap-y-1 pt-1 sm:grid-cols-[minmax(9rem,1fr)_1.25rem_minmax(13rem,1.25fr)]">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-bold tracking-tight text-ink">
                      {row.heldAuthor}
                    </div>
                    <div className="text-[12px] text-ink-3">
                      from <span className="font-mono">{authorsSourceId ? sourceLabel(authorsSourceId) : 'the feed'}</span>
                    </div>
                  </div>
                  <span className="hidden text-center text-[12.5px] text-ink-3 sm:block">is</span>
                  <AuthorSlots
                    value={row.heldAuthor}
                    refs={[]}
                    identities={identities}
                    suggestion={suggestIdentityFor(row.heldAuthor, identities)}
                    disabled={busy}
                    staged
                    onChange={(refs) => onAssign(row.heldAuthor!, refs)}
                    onCreate={
                      supportActive
                        ? undefined
                        : async (name) => (await createIdentity({ displayName: name })).seedLocalId
                    }
                  />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    )}
    {automationActive && !supportActive ? (
      <p className="mt-3 text-[12.5px] text-ink-3">
        Publish automation is on for this account.{' '}
        {/* Never behind Premium: removing PermaPress's key is the owner's to do (0219, 0222). */}
        {disconnectHold ?? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onDisconnect()}
            className={cn('border-0 bg-transparent p-0', inkVerbClass, 'disabled:cursor-not-allowed disabled:opacity-50')}
          >
            Disconnect automation
          </button>
        )}
      </p>
    ) : null}
  </section>
  )
}

export default RunsSection
