import { FC, useState } from 'react'
import { Link } from 'react-router'
import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'
import { dayjs } from '~/helpers'
import { formatFrozenPublishCost, readPublishCost } from '~/helpers/publishCostRunSnapshot'
import { RUN_NEEDS_SENTENCE } from '~/helpers/runKinds'
import { PUBLISH_RUN_STEPS } from './publishRunSteps'
import type { PublishRun } from './usePublishRun'

type Props = {
  seedLocalId: string
  /** The host's run (usePublishRun). */
  run: PublishRun
  /** e.g. Post · run, Publication · run */
  kicker?: string
  title?: string
  className?: string
  onClose?: () => void
}

const PublishRunInspector: FC<Props> = ({
  seedLocalId,
  run,
  kicker = 'Run',
  title,
  className,
  onClose,
}) => {
  const {
    value,
    context,
    latestRecord,
    isError,
    isRecoverable,
    isLive,
    stepIndex: activeStep,
    failureMessage,
    failureDetails,
  } = run

  const [detailsOpen, setDetailsOpen] = useState(false)

  const startedAtMs = latestRecord?.startedAt
  const startedLabel =
    startedAtMs != null ? dayjs(startedAtMs).format('h:mm A') : null

  const publishModeLabel =
    context?.publishMode === 'new_version'
      ? 'New version'
      : context?.publishMode === 'patch'
        ? 'Publish updates'
        : null

  const displayTitle = title?.trim() || 'Untitled'
  const frozenCost = readPublishCost(seedLocalId)

  return (
    <div
      className={cn(
        'w-[min(100vw-2rem,340px)] border border-rule bg-paper text-ink shadow-[0_10px_34px_rgba(15,20,25,0.09)]',
        className,
      )}
      role="dialog"
      aria-label="Run"
    >
      <div className="px-[18px] pb-3 pt-4">
        <p className="mb-1 font-mono text-[10.5px] uppercase tracking-[0.04em] text-ink-3">
          {kicker}
          {publishModeLabel ? ` · ${publishModeLabel}` : ''}
        </p>
        <h3 className="m-0 text-[15px] font-bold tracking-[-0.02em] text-ink">{displayTitle}</h3>
        <p className="mt-1.5 text-[12.5px] leading-normal text-ink-3">
          {startedLabel
            ? <>Of the form as it was at {startedLabel}. </>
            : <>Of the form as it was when you pressed Publish. </>}
          <span className="font-semibold text-ink">
            Edits after that will be the next publish.
          </span>
        </p>
        {frozenCost != null ? (
          <p className="mt-1.5 text-[12.5px] leading-normal text-ink-3">
            This run · {formatFrozenPublishCost(frozenCost)}
          </p>
        ) : null}
        {isLive ? (
          <p className="mt-1.5 text-[12.5px] leading-normal text-ink-3">{RUN_NEEDS_SENTENCE.tab}</p>
        ) : null}
      </div>

      {value === 'stopping' && (
        <p className="border-t border-rule px-[18px] py-3 text-[12.5px] text-ink-2">
          Run skipped — another run was already in progress.
        </p>
      )}

      <ol className="m-0 list-none border-t border-rule p-0 py-1" aria-label="Run steps">
        {PUBLISH_RUN_STEPS.map((step, stepIdx) => {
          const isFailHere = isError && stepIdx === activeStep
          const isDone = !isFailHere && stepIdx < activeStep
          const isNow = !isFailHere && !isError && isLive && stepIdx === activeStep
          const detail = isFailHere && failureMessage ? failureMessage : null

          return (
            <li
              key={step.id}
              className="flex items-baseline gap-3 px-[18px] py-[9px]"
              aria-current={isNow || isFailHere ? 'step' : undefined}
            >
              <span className="w-3.5 shrink-0 font-mono text-[11px] text-ink-3">
                {stepIdx + 1}
              </span>
              <div className="min-w-0">
                <div
                  className={cn(
                    'text-[13px] tracking-[-0.01em]',
                    isDone && 'font-normal text-ink-2',
                    isNow && 'font-bold text-ink',
                    isFailHere && 'font-bold text-ink',
                    !isDone && !isNow && !isFailHere && 'font-semibold text-ink-3',
                  )}
                >
                  {step.name}
                </div>
                {detail && (
                  <div className="mt-0.5 text-xs text-ink-2">
                    {detail}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      {isError && isRecoverable && (run.wayOn.dismiss || run.canSendAgain) && (
        <p className="border-t border-rule px-[18px] py-3 text-[12.5px] leading-normal text-ink-2">
          {run.canSendAgain
            ? 'Send again gives up checking and attests this version again. If the earlier one did land, the version is attested twice.'
            : run.wayOn.retry
              ? 'Nothing from this run can still land. Dismiss ends it, and Publish starts over from the upload.'
              : 'Retry would fail the same way. Dismiss ends the run, and Publish starts over from the upload.'}
        </p>
      )}

      {isError && failureDetails && (
        <div className="border-t border-rule px-[18px] py-3">
          <button
            type="button"
            className="text-left text-xs font-medium text-ink-2 underline hover:text-ink"
            onClick={() => setDetailsOpen((o) => !o)}
            aria-expanded={detailsOpen}
          >
            {detailsOpen ? 'Hide details' : 'Details'}
          </button>
          {detailsOpen && (
            <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-words text-xs text-ink-3">
              {failureDetails}
            </pre>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-rule px-[18px] py-3">
        {isError && isRecoverable && run.wayOn.retry && (
          <button
            type="button"
            className={buttonVariants({ size: 'chip' })}
            onClick={run.retry}
          >
            Retry
          </button>
        )}
        {isError && run.wayOn.dismiss && (
          <button
            type="button"
            className={buttonVariants({ variant: run.wayOn.retry ? 'outline' : 'default', size: 'chip' })}
            onClick={() => void run.dismiss()}
          >
            Dismiss
          </button>
        )}
        {run.canSendAgain && (
          <button
            type="button"
            className={buttonVariants({ variant: 'outline', size: 'chip' })}
            onClick={run.sendAgain}
          >
            Send again
          </button>
        )}
        {run.canStop && (
          <button
            type="button"
            className={buttonVariants({ variant: 'outline', size: 'chip' })}
            onClick={run.stop}
          >
            Stop
          </button>
        )}
        {!!seedLocalId && (
          <Link
            to="/activity"
            className="inline-flex items-center rounded-full px-2 py-[5px] text-[12.5px] font-semibold text-ink-2 hover:text-ink"
          >
            View runs
          </Link>
        )}
        {onClose && (
          <button
            type="button"
            className="ml-auto inline-flex items-center rounded-full px-2 py-[5px] text-[12.5px] font-semibold text-ink-2 hover:text-ink"
            onClick={onClose}
          >
            Hide
          </button>
        )}
      </div>
    </div>
  )
}

export default PublishRunInspector
