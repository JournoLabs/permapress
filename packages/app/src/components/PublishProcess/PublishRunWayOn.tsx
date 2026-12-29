import type { FC } from 'react'
import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'
import type { PublishRun } from './usePublishRun'

/*
 * The way on for a run that waits for the author (0275): what each choice does, and its buttons, or
 * where the run waits when another tab has it, or what it waits for when none has. The run inspector and a run's own page in Activity
 * both draw it.
 */

type Props = { run: PublishRun; className?: string }

export const PublishRunWayOnNote: FC<Props> = ({ run, className }) => {
  if (run.waitsInOtherTab) {
    return (
      <p className={cn('leading-normal text-ink-2', className)}>
        This run is waiting in another tab. Retry it there.
      </p>
    )
  }
  if (run.noTabLine) return <p className={cn('leading-normal text-ink-2', className)}>{run.noTabLine}</p>
  if (!run.isRecoverable || (!run.wayOn.dismiss && !run.canSendAgain)) return null
  return (
    <p className={cn('leading-normal text-ink-2', className)}>
      {run.canSendAgain
        ? 'Send again gives up checking and attests this version again. If the earlier one did land, the version is attested twice.'
        : run.wayOn.retry
          ? 'Nothing from this run can still land. Dismiss ends it, and Publish starts over from the upload.'
          : 'Retry would fail the same way. Dismiss ends the run, and Publish starts over from the upload.'}
    </p>
  )
}

export const PublishRunWayOnActions: FC<{ run: PublishRun }> = ({ run }) => (
  <>
    {run.wayOn.retry && (
      <button type="button" className={buttonVariants({ size: 'chip' })} onClick={run.retry}>
        Retry
      </button>
    )}
    {run.wayOn.dismiss && (
      <button
        type="button"
        className={buttonVariants({ variant: run.wayOn.retry ? 'outline' : 'default', size: 'chip' })}
        onClick={() => void run.dismiss()}
      >
        Dismiss
      </button>
    )}
    {run.canSendAgain && (
      <button type="button" className={buttonVariants({ variant: 'outline', size: 'chip' })} onClick={run.sendAgain}>
        Send again
      </button>
    )}
  </>
)
