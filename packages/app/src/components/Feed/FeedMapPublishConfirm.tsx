import { useEffect, useRef, useState, type FC } from 'react'
import { Check, CircleX } from 'lucide-react'
import { estimateHostPublishCost } from '~/helpers/publishMarketRates'
import type { IItem } from '@seedprotocol/sdk'
import Seal from '~/components/imprint/Seal'
import { PUBLISH_RUN_STEPS } from '~/components/PublishProcess/publishRunSteps'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import type { FeedMapConfirmCopy, FeedMapConfirmRun } from '~/helpers/feedMapFirstPublish'
import {
  confirmAboutCostSentence,
  confirmCoveredSentence,
  snapshotPublishCost,
  type PublishCostSnapshot,
} from '~/helpers/publishCost'
import { rememberPublishCost } from '~/helpers/publishCostRunSnapshot'
import { RUN_NEEDS_SENTENCE, type RunNeeds } from '~/helpers/runKinds'

type Props = {
  open: boolean
  copy: FeedMapConfirmCopy | null
  items?: Array<IItem<any> | null | undefined>
  busy?: boolean
  /** After the press: the run, then its result (0242). */
  run?: FeedMapConfirmRun | null
  /** What the run depends on, said in runKinds' words while it's live (0262). */
  needs: RunNeeds
  /** 0077's step for the record publishing, from its publish machine. */
  liveStepIndex?: number
  onCancel: () => void
  onConfirm: () => void
  onHide?: () => void
  onDone?: () => void
  onRetry?: () => void
}

/** Seconds on the step in progress: observed, where a percentage would be invented (0242). */
function useStepSeconds(key: string | null): number {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    setSeconds(0)
    if (key == null) return
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [key])
  return seconds
}

const FeedMapPublishConfirm: FC<Props> = ({
  open,
  copy,
  items,
  busy,
  run,
  needs,
  liveStepIndex = 0,
  onCancel,
  onConfirm,
  onHide,
  onDone,
  onRetry,
}) => {
  const [costLine, setCostLine] = useState<string | null>(null)
  const perItemRef = useRef<Array<{ seedLocalId: string } & PublishCostSnapshot>>([])

  useEffect(() => {
    if (!open || !copy?.needsConfirm) {
      setCostLine(null)
      perItemRef.current = []
      return
    }
    const listed = items ?? []
    let cancelled = false
    void (async () => {
      let total = 0
      let anyCovered = false
      const remembered: Array<{ seedLocalId: string } & PublishCostSnapshot> = []
      for (const item of listed) {
        if (!item?.seedLocalId) {
          if (!cancelled) {
            setCostLine(null)
            perItemRef.current = []
          }
          return
        }
        try {
          const snap = snapshotPublishCost(await estimateHostPublishCost(item))
          remembered.push({ seedLocalId: item.seedLocalId, ...snap })
          total += snap.youPay
          if (snap.youPay === 0 && snap.networkUsd > 0) anyCovered = true
        } catch {
          if (!cancelled) {
            setCostLine(null)
            perItemRef.current = []
          }
          return
        }
      }
      if (cancelled) return
      perItemRef.current = remembered
      const rounded = Math.round(total * 100) / 100
      setCostLine(
        rounded > 0
          ? confirmAboutCostSentence(rounded)
          : anyCovered
            ? confirmCoveredSentence('these')
            : null,
      )
    })()
    return () => {
      cancelled = true
    }
  }, [open, copy, items])

  const closingIndex = PUBLISH_RUN_STEPS.length
  const stepIndex = !run
    ? 0
    : run.closing
      ? closingIndex
      : run.state === 'failed'
        ? (run.failedStep ?? 0)
        : Math.min(liveStepIndex, closingIndex - 1)
  const seconds = useStepSeconds(
    run?.state === 'running' ? `${run.progress?.record.seedLocalId ?? ''}:${stepIndex}` : null,
  )
  // The button that answers the dialog's current state takes focus as the state changes.
  const answerRef = useRef<HTMLButtonElement>(null)
  const runState = run?.state
  useEffect(() => {
    if (runState) answerRef.current?.focus()
  }, [runState])

  if (!copy?.needsConfirm) return null

  const many = copy.records.length > 1
  // Before the first record reports progress (the session, the wallet), the first unpublished
  // one is the record being prepared.
  const currentId =
    run?.progress?.record.seedLocalId ??
    copy.records.find((record) => !run?.published.includes(record.seedLocalId))?.seedLocalId
  const what = many ? `${copy.records.length} records` : (copy.records[0]?.name ?? '')
  const steps = [...PUBLISH_RUN_STEPS.map((step) => step.name), run?.closingStep ?? '']

  const close = () => {
    if (!run) {
      if (!busy) onCancel()
    } else if (run.state === 'running') onHide?.()
    else if (run.state === 'done') onDone?.()
    else onCancel()
  }

  return (
    <Dialog
      open={open && !run?.hidden}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <DialogContent aria-describedby={undefined} aria-busy={run?.state === 'running'}>
        <DialogTitle className="flex items-center gap-1.5">
          {!run
            ? copy.title
            : run.state === 'running'
              ? `Publishing ${what}`
              : run.state === 'done'
                ? (
                  <>
                    Published {what}
                    <Seal label="Has a record" />
                  </>
                )
                : run.closing
                  ? run.closingFailure
                  : `Couldn’t publish ${run.progress?.record.name ?? what}`}
        </DialogTitle>
        <ul className="mt-3 m-0 list-none p-0">
          {copy.records.map((record) => {
            const published = run && (run.state === 'done' || run.published.includes(record.seedLocalId))
            const current = currentId === record.seedLocalId && !run?.closing
            return (
              <li
                key={record.seedLocalId}
                className="flex items-baseline justify-between gap-3 border-b border-rule py-2 text-[13.5px] text-ink"
              >
                <span className="font-semibold tracking-tight">{record.name}</span>
                <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3">
                  {!run ? (
                    record.standIn ? 'Kept byline' : record.kind
                  ) : published ? (
                    <>
                      <Seal label="Has a record" />
                      Published
                    </>
                  ) : current && run.state === 'failed' ? (
                    'Not published'
                  ) : current ? (
                    steps[stepIndex]
                  ) : (
                    'Waiting'
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        {run ? (
          <div className="mt-3.5 bg-wash px-3.5 py-3">
            {many && run.progress && run.state !== 'done' && !run.closing ? (
              <p className="m-0 mb-2 text-[12px] font-semibold text-ink-3">
                {run.progress.record.name} · {run.progress.index} of {run.progress.total}
              </p>
            ) : null}
            <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Run steps" aria-live="polite">
              {steps.map((name, i) => {
                const done = run.state === 'done' || i < stepIndex
                const failed = run.state === 'failed' && i === stepIndex
                const now = run.state === 'running' && i === stepIndex
                return (
                  <li
                    key={name}
                    className={
                      failed || now
                        ? 'flex items-center gap-2.5 text-[13.5px] font-bold text-ink'
                        : done
                          ? 'flex items-center gap-2.5 text-[13.5px] text-ink-2'
                          : 'flex items-center gap-2.5 text-[13.5px] text-ink-3'
                    }
                    aria-current={now || failed ? 'step' : undefined}
                  >
                    <span className="inline-flex size-3.5 shrink-0 items-center justify-center" aria-hidden>
                      {failed ? (
                        <CircleX className="size-3.5 text-fail" />
                      ) : done ? (
                        <Check className="size-3.5 text-ink" strokeWidth={3} />
                      ) : now ? (
                        <span className="size-3 animate-spin rounded-full border-2 border-rule border-t-ink motion-reduce:animate-none" />
                      ) : (
                        <span className="size-3 rounded-full border border-field" />
                      )}
                    </span>
                    {name}
                    {now && seconds > 0 ? (
                      <span className="ml-auto font-mono text-[12px] font-normal text-ink-3">{seconds} s</span>
                    ) : null}
                  </li>
                )
              })}
            </ol>
          </div>
        ) : (
          <>
            {copy.body.map((line) => (
              <p key={line} className="mt-3 text-[12.5px] leading-snug text-ink-3">
                {line}
              </p>
            ))}
            {costLine ? (
              <p className="mt-3 text-[12.5px] leading-snug text-ink-3">{costLine}</p>
            ) : null}
          </>
        )}
        {run?.state === 'running' ? (
          <p className="mt-3 text-[12.5px] leading-snug text-ink-3">
            {run.waitingOn ?? RUN_NEEDS_SENTENCE[needs]}
          </p>
        ) : run?.state === 'done' && run.doneNote ? (
          <p className="mt-3 text-[12.5px] leading-snug text-ink-3">{run.doneNote}</p>
        ) : run?.state === 'failed' ? (
          <p className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" role="alert">
            {run.error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {!run ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={onCancel}
              >
                Cancel
              </Button>
              {/* The dialog's one verb: it publishes the records it lists, so it is --press whether the
                  page goes on to Save or Turn on (0118, principle 12). */}
              <Button
                type="button"
                size="verb"
                disabled={busy}
                onClick={() => {
                  for (const { seedLocalId } of copy.records) {
                    const quoted = perItemRef.current.find((row) => row.seedLocalId === seedLocalId)
                    rememberPublishCost(
                      seedLocalId,
                      quoted ? { youPay: quoted.youPay, networkUsd: quoted.networkUsd } : null,
                    )
                  }
                  onConfirm()
                }}
              >
                {copy.confirmLabel}
              </Button>
            </>
          ) : run.state === 'running' ? (
            <>
              {/* No Cancel once the run starts: the closing write needs every record's uid (0242). */}
              <Button ref={answerRef} type="button" variant="outline" onClick={onHide}>
                Hide
              </Button>
              {/* Full strength: it is the dialog's state, not an unavailable action. */}
              <Button type="button" size="verb" disabled aria-busy="true" className="disabled:opacity-100">
                Publishing…
              </Button>
            </>
          ) : run.state === 'done' ? (
            <Button ref={answerRef} type="button" variant="outline" onClick={onDone}>
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              <Button ref={answerRef} type="button" size="verb" onClick={onRetry}>
                Try again
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FeedMapPublishConfirm
