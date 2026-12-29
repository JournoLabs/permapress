import { useEffect, useState, type FC } from 'react'
import { isLive, WAITING_FOR_ANSWER } from 'durable-runs'
import { Button, inkVerbClass } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { RUN_NEEDS_SENTENCE } from '~/helpers/runKinds'
import type { SupportRequestAction } from '~/helpers/supportRequestApi'
import { supportRequestStore, useSupportRequestState } from '~/helpers/supportRequestStore'
import { cn } from '~/lib/utils'
import { runs } from '~/services/runs/appRuns'
import {
  actionStates,
  SUPPORT_REQUEST_KIND,
  supportRequestInput,
  type SupportRequestInput,
} from '~/services/supportRequest/supportRequestRun'
import { useSupportRequestRuns } from '~/services/supportRequest/useSupportRequestRuns'

const underlineClass = cn(inkVerbClass, 'text-[13.5px]')

const WAITING_NOTE: Record<string, string> = {
  wallet: 'Waiting for your account. Connect it and this carries on.',
  session: 'Waiting for you to sign in. Sign in and this carries on.',
}

/** Seconds on the action in progress: observed, where a percentage would be invented (0242). */
function useSeconds(since: number | undefined): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (since === undefined) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [since])
  return since === undefined ? 0 : Math.max(0, Math.floor((now - since) / 1000))
}

/** An error message ends with a full stop before the next sentence follows it. */
function sentence(text: string): string {
  return /[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`
}

function pressVerb(actions: SupportRequestAction[]): string {
  if (actions.length === 1) return actions[0]!.verb
  return actions.length === 2 ? 'Do both' : `Do all ${actions.length}`
}

function lede(actions: SupportRequestAction[]): string {
  const does = actions.length === 1 ? 'this' : actions.length === 2 ? 'both' : `all ${actions.length}`
  return `One press does ${does}. Nothing changes until you press.`
}

/**
 * A support request (0261): what support asked for, in the server's words, and one press that does
 * it. After the press it is 0242's confirm: the dialog shows the run, and Hide hands it to the
 * Running card (0262). The words come from the server; this file writes only the frame.
 */
const SupportRequestModal: FC = () => {
  const { request, modalOpen } = useSupportRequestState()
  const run = useSupportRequestRuns(request?.id)[0] ?? null
  // A run from this load keeps its words after the request closes, or the session ends under it.
  const [lastRun, setLastRun] = useState<typeof run>(null)
  useEffect(() => {
    if (run) setLastRun(run)
  }, [run])
  const shown = run ?? (request ? null : lastRun)

  const actions: SupportRequestAction[] =
    request?.actions ?? (shown ? supportRequestInput(shown).actions : [])
  const states = actionStates(shown, actions)
  const live = shown !== null && isLive(shown.status)
  const parked = shown?.status === 'waiting' && shown.waitingFor === WAITING_FOR_ANSWER
  const failed = shown?.status === 'failed' || shown?.status === 'stopped' || shown?.status === 'interrupted' || parked
  const done = shown?.status === 'completed'
  const phase: 'ask' | 'running' | 'failed' | 'done' = done ? 'done' : failed ? 'failed' : live ? 'running' : 'ask'
  const current = actions.find((action) => states[action.key] === 'running' || states[action.key] === 'failed')
  const seconds = useSeconds(phase === 'running' ? shown?.currentStep?.startedAt : undefined)
  const todo = actions.filter((action) => !action.done)

  if (actions.length === 0) return null

  const title =
    phase === 'ask'
      ? 'PermaPress support needs your OK'
      : phase === 'running'
        ? actions.length === 1
          ? actions[0]!.doing
          : 'Working through the request'
        : phase === 'failed'
          ? (current?.failed ?? 'Couldn’t finish the request')
          : actions.length === 1
            ? actions[0]!.finished
            : 'All done'

  const press = () => {
    if (!request) return
    void runs.start(
      SUPPORT_REQUEST_KIND,
      { requestId: request.id, actions: todo } satisfies SupportRequestInput,
      { dedupeKey: String(request.id), subjects: [String(request.id)] },
    )
  }

  const rowState = (action: SupportRequestAction) => {
    const state = states[action.key]
    if (state === 'done') return 'Done'
    if (state === 'running') {
      return shown?.status === 'waiting' ? WAITING_NOTE[shown.waitingFor ?? ''] ?? 'Waiting' : `${seconds}s`
    }
    if (state === 'failed') return 'Didn’t finish'
    return phase === 'ask' ? '' : 'Next'
  }

  return (
    <Dialog open={modalOpen} onOpenChange={(open) => !open && supportRequestStore.close()}>
      <DialogContent className="w-[min(34rem,calc(100vw-2rem))]" aria-describedby="support-request-lede">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription id="support-request-lede" className="mt-1.5 text-[14px] text-ink-2">
          {phase === 'ask' ? lede(todo) : phase === 'done' ? 'Support can see this is finished.' : null}
        </DialogDescription>

        <ul className="mt-3.5 border-t border-rule">
          {actions.map((action) => {
            const state = states[action.key]
            const text = rowState(action)
            return (
              <li key={action.key} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 border-b border-rule py-3">
                <span className="text-[14.5px] font-bold tracking-tight text-ink">{action.title}</span>
                <span
                  className={cn(
                    'whitespace-nowrap text-right text-[12.5px] text-ink-3',
                    state === 'failed' && 'font-semibold text-ink',
                  )}
                >
                  {state === 'failed' ? <span aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-fail align-[1px]" /> : null}
                  {text}
                </span>
                {/* `turn_feeds_on` names its feeds first, then says what turning them on does (0313). */}
                {state !== 'done' && action.feeds?.length ? (
                  <span className="col-span-2 text-[13px] font-semibold text-ink">
                    {action.feeds.map((feed) => feed.name).join(' · ')}
                  </span>
                ) : null}
                {state !== 'done' ? (
                  <span className="col-span-2 max-w-[56ch] text-[13px] text-ink-2">{action.sentence}</span>
                ) : null}
                {state !== 'done' && action.titles?.length ? (
                  <span className="col-span-2 mt-1 text-[12.5px] text-ink-3">
                    {action.titles.join(' · ')}
                    {action.moreCount ? ` and ${action.moreCount} more` : ''}
                  </span>
                ) : null}
              </li>
            )
          })}
        </ul>

        {phase === 'failed' ? (
          <p role="alert" className="mt-3 text-[13.5px] text-ink">
            {parked
              ? 'PermaPress couldn’t tell whether your automation reconnected, so it wasn’t tried again. Try again checks once more.'
              : `${sentence(shown?.error?.message ?? 'This didn’t finish.')} Anything already done stays done.`}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <p className="min-w-[15rem] flex-1 text-[12.5px] text-ink-3">
            {phase === 'ask'
              ? 'Support can’t do this for you: it needs your account. Later is fine. It stays in the sidebar.'
              : phase === 'running'
                ? shown?.status === 'waiting'
                  ? (WAITING_NOTE[shown.waitingFor ?? ''] ?? RUN_NEEDS_SENTENCE.tab)
                  : RUN_NEEDS_SENTENCE.tab
                : null}
          </p>
          <div className="ml-auto flex items-center gap-3.5">
            {phase === 'ask' ? (
              <>
                <button type="button" className={underlineClass} onClick={() => supportRequestStore.close()}>
                  Not now
                </button>
                <Button type="button" size="verb" onClick={press} disabled={!request}>
                  {pressVerb(todo)}
                </Button>
              </>
            ) : phase === 'running' ? (
              <>
                <button type="button" className={underlineClass} onClick={() => supportRequestStore.close()}>
                  Hide
                </button>
                <Button type="button" size="verb" disabled aria-busy>
                  Working…
                </Button>
              </>
            ) : phase === 'failed' ? (
              <>
                <button type="button" className={underlineClass} onClick={() => supportRequestStore.close()}>
                  Not now
                </button>
                <Button type="button" size="verb" onClick={() => shown && void runs.retry(shown.id)}>
                  Try again
                </Button>
              </>
            ) : (
              <button type="button" className={underlineClass} onClick={() => supportRequestStore.close()}>
                Done
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default SupportRequestModal
