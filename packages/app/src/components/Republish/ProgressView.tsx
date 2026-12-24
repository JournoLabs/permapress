import { useEffect, useState, type FC } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { Seal } from '~/components/imprint'
import SectionLabel from '~/components/imprint/SectionLabel'
import { Button, underlineActionClass } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import type { FeedItemRunResponse } from '~/helpers/autoPublishApi'
import { runRowState } from '~/helpers/feedRunRows'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { publicHostOrigin } from '~/helpers/publicHost'
import type { Candidate, Migration } from '~/helpers/republishApi'
import { candidateOutcome, formatDay, postRows, progressCells, statusLine } from '~/helpers/republishView'
import { delayedCommitToast } from '~/helpers/toast'
import { useRevokedSeeds } from '~/hooks/useRevokedSeeds'

type Props = {
  m: Migration
  candidates: Candidate[]
  publicationName: string
  /** The publication's public page, for View publication ↗ once finished. */
  publicationUrl: string | null
  /** This Re-publish's held and failed runs, from the pipeline's Runs (0299's cards). */
  waiting: FeedItemRunResponse[]
  isAuthorAssigned?: (name: string) => boolean
  /** The pipeline holds a name nobody assigned; the Re-publish's own rule comes first. */
  holding: boolean
  busy: boolean
  retryingRunId: number | null
  onRetry: (runIds: number[]) => void
  onDecide: () => void
  pause: () => Promise<unknown>
  resume: () => Promise<unknown>
  cancel: () => Promise<unknown>
  /** Reopens the steps, for the next batch. */
  onSettings: () => void
  /** After a cancel: a new Re-publish of the same site with the posts that weren't published. */
  onStartNew?: (candidateIds: number[]) => void
  /** Off: New posts won't come over until Auto-publish is on. */
  pipelineEnabled: boolean
  onGoToSetup?: () => void
  /** The server pauses on grant_inactive; Set up the key is the way back. */
  onSetUpKey?: () => void
}

/** UX §6: the Re-publish tab after the first approval. Only what the server observes. */
const ProgressView: FC<Props> = ({
  m,
  candidates,
  publicationName,
  publicationUrl,
  waiting,
  isAuthorAssigned,
  holding,
  busy,
  retryingRunId,
  onRetry,
  onDecide,
  pause,
  resume,
  cancel,
  onSettings,
  onStartNew,
  pipelineEnabled,
  onGoToSetup,
  onSetUpKey,
}) => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  // Cancel is a delayed commit: the row reads as cancelling while the Undo window is open.
  const [cancelling, setCancelling] = useState(false)

  const publishingTitle = candidates.find((c) => c.run?.status === 'publishing')?.title
  const status = statusLine(m, now, { publishingTitle })
  const cells = progressCells(m.progress)
  const paused = m.status === 'paused'
  const live = m.status === 'running' || paused
  const revoked = useRevokedSeeds(candidates.flatMap((c) => candidateOutcome(c, publicationName)?.seedUid ?? []))
  const rows = postRows(candidates, publicationName, publicHostOrigin, revoked)
  const notPublished = rows.filter((r) => !r.published)

  const onCancel = () => {
    setCancelling(true)
    delayedCommitToast({
      text: `Cancelling the Re-publish of ${m.site}.`,
      commit: async () => {
        try {
          await cancel()
        } finally {
          setCancelling(false)
        }
      },
      undone: () => setCancelling(false),
    })
  }

  const needsYou = waiting.map((run) => ({
    run,
    row: runRowState(run, pipelineEnabled, { republish: m, isAssigned: isAuthorAssigned, holding }),
  }))
  const failed = needsYou.filter(({ row }) => row.kind === 'failed' && row.canRetry).map(({ run }) => run.id)

  return (
    <div className="max-w-3xl text-[13.5px] text-ink">
      <div className="flex flex-wrap items-baseline gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 font-semibold">{cancelling ? 'Cancelling…' : status.line}</p>
          {status.second ? <p className="m-0 mt-0.5 text-[12.5px] text-ink-3">{status.second}</p> : null}
          {m.status === 'done' ? (
            <p className="m-0 mt-0.5 text-[12.5px] text-ink-3">
              {publicationName} lists them by their original dates.
              {publicationUrl ? (
                <>
                  {' '}
                  <a
                    href={publicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={underlineActionClass}
                    onClick={(e) => {
                      e.preventDefault()
                      void openExternalUrl(publicationUrl)
                    }}
                  >
                    View publication
                    <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden />
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {m.status === 'done' && !pipelineEnabled ? (
            <p className="m-0 mt-0.5 text-[12.5px] text-ink-3">
              New posts on {m.site} won’t come over until you turn Auto-publish on.{' '}
              {onGoToSetup ? (
                <button type="button" className={underlineActionClass} onClick={onGoToSetup}>
                  Go to Setup
                </button>
              ) : null}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {m.status === 'running' ? (
            <Button type="button" variant="outline" size="sm" disabled={busy || cancelling} onClick={() => void pause()}>
              Pause
            </Button>
          ) : null}
          {paused && m.pausedReason === 'grant_inactive' && onSetUpKey ? (
            <Button type="button" variant="outline" size="sm" disabled={busy || cancelling} onClick={onSetUpKey}>
              Set up the key
            </Button>
          ) : null}
          {paused && m.progress.publishing === 0 ? (
            <Button type="button" variant="outline" size="sm" disabled={busy || cancelling} onClick={() => void resume()}>
              Resume
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onSettings}>
            Settings
          </Button>
          {live ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" disabled={busy || cancelling}>
                  More
                  <ChevronDown className="ml-0.5 size-3.5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onSelect={onCancel}>Cancel the Re-publish</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {m.status === 'cancelled' && notPublished.length && onStartNew ? (
        <Button
          type="button"
          variant="outline"
          className="mt-3"
          disabled={busy}
          onClick={() => onStartNew(notPublished.map((r) => r.c.id))}
        >
          Start a new Re-publish with these {notPublished.length}
        </Button>
      ) : null}

      <dl className="mt-5 grid grid-cols-4 gap-px border border-rule bg-rule">
        {cells.map((cell) => (
          <div key={cell.label} className="bg-paper px-3 py-2.5">
            <dt className="text-[12px] text-ink-3">{cell.label}</dt>
            <dd className="m-0 mt-0.5 font-mono text-[18px] text-ink">{cell.count}</dd>
          </div>
        ))}
      </dl>

      {waiting.length ? (
        <section className="mt-6">
          <SectionLabel
            aside={
              failed.length > 1 ? (
                <span className="text-[12.5px] text-ink-3">
                  {failed.length} didn’t publish ·{' '}
                  <button
                    type="button"
                    className={underlineActionClass}
                    disabled={busy}
                    onClick={() => onRetry(failed)}
                  >
                    Try again
                  </button>
                </span>
              ) : undefined
            }
          >
            Needs you
          </SectionLabel>
          <p className="m-0 text-[12.5px] text-ink-3">Nothing here publishes until you say so.</p>
          <ul className="mt-2 list-none p-0">
            {needsYou.map(({ run, row }) => {
              return (
                <li key={run.id} className="flex flex-wrap items-baseline gap-3 border-b border-rule py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11.5px] font-semibold text-ink-3">
                      {run.status === 'held' ? 'Held at Authors' : 'Stopped at Publish'}
                    </span>
                    <span className="block font-bold tracking-tight">{run.itemTitle || run.itemKey}</span>
                    <span className="block text-[12.5px] text-ink-3">
                      {row.detail || (row.heldAuthor ? `"${row.heldAuthor}" isn't on the authors list.` : '')}
                    </span>
                  </div>
                  {row.retryFact ? (
                    <span className="text-[12.5px] text-ink-3">{row.retryFact}</span>
                  ) : row.heldAuthor ? (
                    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onDecide}>
                      Decide who this is
                    </Button>
                  ) : row.canRetry ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || retryingRunId === run.id}
                      onClick={() => onRetry([run.id])}
                    >
                      {retryingRunId === run.id ? 'Trying again…' : 'Try again'}
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <section className="mt-6">
        <SectionLabel>All posts</SectionLabel>
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="text-left text-[12px] text-ink-3">
              <th className="py-1.5 font-semibold">Post</th>
              <th className="py-1.5 font-semibold">Outcome</th>
              <th className="py-1.5 font-semibold">Byline</th>
              <th className="py-1.5 font-semibold">Processed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, outcome, pageUrl }) => {
              const processed = c.run?.createdAt ?? null
              return (
                <tr key={c.id} className="border-t border-rule align-baseline">
                  <td className="max-w-[16rem] truncate py-2 pr-3 font-semibold">{c.title || c.url}</td>
                  <td className="py-2 pr-3">
                    <span className="inline-flex items-center gap-1.5">
                      {outcome.tone === 'seal' ? <Seal size={13} /> : null}
                      <span className={outcome.tone === 'muted' ? 'text-ink-3' : 'text-ink'}>{outcome.label}</span>
                    </span>
                    {outcome.sentence ? <span className="block text-[12px] text-ink-3">{outcome.sentence}</span> : null}
                    {pageUrl ? (
                      <a
                        href={pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-[12px] ${underlineActionClass}`}
                        onClick={(e) => {
                          e.preventDefault()
                          void openExternalUrl(pageUrl)
                        }}
                      >
                        View page
                        <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden />
                      </a>
                    ) : null}
                  </td>
                  <td className="py-2 pr-3 text-ink-2">{c.authorNames?.join(', ') || ''}</td>
                  <td className="py-2 text-ink-3">{processed ? formatDay(processed) : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </div>
  )
}

export default ProgressView
