import type { FC } from 'react'
import { Link } from 'react-router'
import Seal from '~/components/imprint/Seal'
import type { CardModel, CardRow } from '~/helpers/runningCard'
import { dismissCardRun } from '~/hooks/useRunningCard'
import { cn } from '~/lib/utils'
import { inkVerbClass } from '~/components/ui/button'

const verbClass = cn(inkVerbClass, 'text-[12.5px]')

/**
 * The Running card (0262), above Getting started at the foot of the workspace nav: 0191's block
 * anatomy, `--wash`, radius zero, no `--press`. Stop isn't here; it stays in the inspector, away
 * from a row people click to look.
 */
const RunningCard: FC<{ card: CardModel | null; onNavigate?: () => void }> = ({ card, onNavigate }) => {
  if (!card) return null

  const open = (row: CardRow) => {
    // Opening a row that has ended is how it's put away (0159). One waiting for the next load
    // hasn't ended (0295).
    if (row.phase !== 'live' && row.phase !== 'stopped') dismissCardRun(row)
    onNavigate?.()
  }

  return (
    <section aria-label="Running" className="mb-3 bg-wash px-3 pb-2.5 pt-[11px] text-[12.5px] leading-[1.5] text-ink-3">
      <p className="text-[13.5px] font-bold text-ink">{card.label}</p>
      <ul className="mt-1">
        {card.rows.map((row, index) => (
          <li key={row.key} className={cn('py-[5px]', index > 0 && 'border-t border-rule')}>
            <Link
              to={row.href}
              onClick={() => open(row)}
              className="block truncate text-[13px] font-semibold text-ink hover:underline hover:decoration-line hover:underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {row.name}
            </Link>
            <span className={cn('flex items-start gap-1.5', (row.phase === 'failed' || row.phase === 'stopped') && 'text-ink')}>
              {/* Markers sit on the first line when the text wraps. */}
              {row.phase === 'failed' ? (
                <span aria-hidden className="flex h-[1.5em] shrink-0 items-center">
                  <span className="size-[7px] rounded-full bg-fail" />
                </span>
              ) : null}
              {row.sealed ? (
                <span className="flex h-[1.5em] shrink-0 items-center">
                  <Seal label="Has a record" />
                </span>
              ) : null}
              <span className="tabular-nums">{row.text}</span>
            </span>
            {row.phase !== 'live' ? (
              <button type="button" onClick={() => dismissCardRun(row)} className={cn(verbClass, 'mt-0.5')}>
                Dismiss
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {card.more ? (
        <Link to="/activity" onClick={onNavigate} className={cn(verbClass, 'mt-1 inline-block')}>
          All runs
        </Link>
      ) : null}
      {card.sentence ? <p className="mt-1.5">{card.sentence}</p> : null}
      {/* A publish whose tab closed comes back at the next load (0295). */}
      {card.reload ? (
        <button type="button" onClick={() => window.location.reload()} className={cn(verbClass, 'mt-1.5 block')}>
          Reload
        </button>
      ) : null}
      {/* Steps and results only, never each second. */}
      <p className="sr-only" aria-live="polite">
        {card.announce}
      </p>
    </section>
  )
}

export default RunningCard

/** Below `lg`, where the nav is a sheet: the TopBar's chip opens it. */
export const RunningChip: FC<{ card: CardModel | null; onOpen: () => void }> = ({ card, onOpen }) => {
  if (!card) return null
  const first = card.rows.find((row) => row.phase === 'live') ?? card.rows[0]!
  // A publish waiting for the next load didn't fail (0295).
  const failed = card.rows.some((row) => row.phase === 'failed')
  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex min-w-0 max-w-[45vw] items-center gap-2 whitespace-nowrap rounded-full border border-line bg-paper px-3 py-1 text-[12.5px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden"
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          failed ? 'bg-fail' : 'bg-ink',
          card.label === 'Running' && 'animate-pulse motion-reduce:animate-none',
        )}
      />
      <span className="truncate tabular-nums">{card.label === 'Running' ? first.text : card.label}</span>
    </button>
  )
}
