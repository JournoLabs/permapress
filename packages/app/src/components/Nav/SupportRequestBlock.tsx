import type { FC } from 'react'
import { supportRequestStore, useSupportRequestState } from '~/helpers/supportRequestStore'
import { cn } from '~/lib/utils'
import { useSupportRequestRuns } from '~/services/supportRequest/useSupportRequestRuns'

const verbClass =
  'cursor-pointer underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

/**
 * A support request still waiting on the author (0261), at the foot of the workspace nav in the
 * anatomy of 0191's block. It has no Hide: it leaves when the request is done or withdrawn. While its
 * press is running, the Running card carries it instead.
 */
const SupportRequestBlock: FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { request, modalOpen } = useSupportRequestState()
  const pressRuns = useSupportRequestRuns(request?.id)
  if (!request) return null
  // Not isLive: a failed press hides the block too. Whether it should bring the block back is
  // undecided; this keeps what the block did.
  if (pressRuns.some((run) => run.status !== 'completed')) return null
  const waiting = request.actions.filter((action) => !action.done).length
  if (waiting === 0) return null

  const open = () => {
    onNavigate?.()
    supportRequestStore.open()
  }

  return (
    <section aria-label="Support request" className={cn('mb-3 px-3 pb-2.5 pt-[11px]', modalOpen ? 'bg-press-soft' : 'bg-wash')}>
      <div className="flex items-baseline gap-2">
        <button
          type="button"
          onClick={open}
          className="cursor-pointer text-left text-[13.5px] font-bold text-ink hover:underline hover:underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Support request
        </button>
      </div>
      {/* Counts are for what waits on you (principle 76). */}
      <p className="mt-[3px] text-[12.5px] leading-[1.5] text-ink-3">
        {waiting === 1 ? '1 thing' : `${waiting} things`} waiting on you
      </p>
      <div className="mt-2 flex gap-3.5 text-[12.5px]">
        <button type="button" onClick={open} className={cn(verbClass, 'font-bold text-ink')}>
          Open
        </button>
      </div>
    </section>
  )
}

export default SupportRequestBlock
