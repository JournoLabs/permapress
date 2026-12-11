import type { FC } from 'react'
import { startStore } from '~/helpers/gettingStarted'
import { useGettingStarted } from '~/hooks/useGettingStarted'
import { cn } from '~/lib/utils'

const verbClass =
  'cursor-pointer underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

/**
 * Getting started, at the foot of the workspace nav (0191). Not a nav item: it says when it leaves.
 * After the first publish it reads *You're set up* for the rest of that session, then goes.
 */
const GettingStartedBlock: FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const g = useGettingStarted()
  if (!g.loaded || !g.shown) return null

  const open = () => {
    onNavigate?.()
    startStore.open()
  }

  return (
    <section
      aria-label="Getting started"
      className={cn('mb-3 px-3 pb-2.5 pt-[11px]', g.store.modalOpen ? 'bg-press-soft' : 'bg-wash')}
    >
      <div className="flex items-baseline gap-2">
        <button
          type="button"
          onClick={open}
          className="cursor-pointer text-left text-[13.5px] font-bold text-ink hover:underline hover:underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {g.hasPublished ? 'You’re set up' : 'Getting started'}
        </button>
        {/* Counts are for what waits on you (principle 76). */}
        {!g.hasPublished && g.remaining > 0 ? (
          <span className="ml-auto whitespace-nowrap text-[12.5px] font-semibold tabular-nums text-ink-3">
            {g.remaining} to go
          </span>
        ) : null}
      </div>
      <p className="mt-[3px] text-[12.5px] leading-[1.5] text-ink-3">
        {g.hasPublished
          ? 'Your first page is live. This leaves the sidebar the next time you open PermaPress.'
          : 'Goes away after your first publish.'}
      </p>
      <div className="mt-2 flex gap-3.5 text-[12.5px]">
        {g.hasPublished ? (
          <button type="button" onClick={() => startStore.hide()} className={cn(verbClass, 'font-bold text-ink')}>
            Dismiss now
          </button>
        ) : (
          <>
            <button type="button" onClick={open} className={cn(verbClass, 'font-bold text-ink')}>
              Open
            </button>
            <button type="button" onClick={() => startStore.hide()} className={cn(verbClass, 'font-semibold text-ink-2')}>
              Hide
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export default GettingStartedBlock
