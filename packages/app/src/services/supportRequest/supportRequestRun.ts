import {
  defineRun,
  isLive,
  type ReconcileAnswer,
  type RunDefinition,
  type RunRow,
  type RunView,
  WAITING_FOR_ANSWER,
} from 'durable-runs'
import type { FeedAutomationGrantResponse, FeedPipelineResponse, KeyToRemove } from '~/helpers/autoPublishApi'
import { outcomeLine, removeKeys } from '~/helpers/keyRemoval'
import { ApiError } from '~/helpers/permapressApi'
import type { CardRun } from '~/helpers/runningCard'
import type { SupportActionKey, SupportRequestAction } from '~/helpers/supportRequestApi'
import { stepAt, type RunPlace } from '~/services/runs/stepAt'

/**
 * A support request's one press (0261), as a durable run: each action the owner agreed to, in the
 * server's order, above the routes (0262). The server's check decides whether an action is done;
 * the run reports each one and believes the answer, not itself.
 */
export type SupportRequestInput = {
  requestId: number
  /** What the owner read when they pressed, so a page opened later can show it again. */
  actions: SupportRequestAction[]
}

export type SupportRequestOutput = { requestDone: boolean }

type Feed = { pipelineId: number; name: string }

export type SupportRequestDeps = {
  /** Takes every key the API still lists to remove off the owner's account (0301, 0313). */
  removeOldKeys: (token: string) => Promise<void>
  /** Enrolls a key on the current executor, and removes the old one when a new one replaced it. */
  renew: (token: string) => Promise<{ oldKeyRemoved: boolean | null }>
  /** The owner's Turn on for each feed (0149: it reads a baseline). One already on is not an error. */
  turnFeedsOn: (token: string, feeds: Feed[]) => Promise<void>
  /** Tries the named runs again; one already queued is not an error. */
  retry: (token: string, runs: { pipelineId: number; runId: number }[]) => Promise<void>
  supportAccessOn: (token: string) => Promise<void>
  report: (
    token: string,
    requestId: number,
    key: SupportActionKey,
    outcome: { ok: true } | { ok: false; error: string },
  ) => Promise<{ done: boolean; requestDone: boolean }>
  /** Whether the server sees this action done: true once the request has closed; null when it can't say. */
  actionDone: (token: string, requestId: number, key: SupportActionKey) => Promise<boolean | null>
}

export const SUPPORT_REQUEST_KIND = 'support-request'

/** A support-request run's input. Runs store input untyped; this is the one place it is cast. */
export function supportRequestInput(run: Pick<RunRow, 'input'>): SupportRequestInput {
  return run.input as unknown as SupportRequestInput
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Whether the key is renewed. Anything short of a clear answer is `unknown`: enrolling twice adds a key. */
export async function reconcileRenew(
  token: string,
  requestId: number,
  deps: Pick<SupportRequestDeps, 'actionDone'>,
): Promise<ReconcileAnswer<{ done: boolean; requestDone: boolean }>> {
  let done: boolean | null
  try {
    done = await deps.actionDone(token, requestId, 'renew_automation')
  } catch {
    return { happened: 'unknown' }
  }
  if (done === null) return { happened: 'unknown' }
  // Whether the rest of the request is done is the later steps' to find out.
  return done ? { happened: true, result: { done: true, requestDone: false } } : { happened: false }
}

/**
 * Whether the old keys are off. Unlike enrolling, repeating is safe: the repeat reads keys-to-remove
 * again, which closes the records the chain shows gone, so a removal that landed and wasn't checked
 * doesn't ask the wallet again (0313). Anything short of a clear yes repeats.
 */
export async function reconcileRemoval(
  token: string,
  requestId: number,
  deps: Pick<SupportRequestDeps, 'actionDone'>,
): Promise<ReconcileAnswer<{ done: boolean; requestDone: boolean }>> {
  const done = await deps.actionDone(token, requestId, 'remove_old_key').catch(() => null)
  return done ? { happened: true, result: { done: true, requestDone: false } } : { happened: false }
}

export type RemoveOldKeysApi = {
  list: (token: string) => Promise<KeyToRemove[]>
  revoke: (key: KeyToRemove) => Promise<void>
  check: (token: string, id: number) => Promise<{ closed: boolean }>
}

/**
 * `remove_old_key` (0313): the band's removal, for every record the API lists when the step runs,
 * not the ones open when the request was made. Fails with the band's own line (0301).
 */
export async function removeOldKeys(token: string, api: RemoveOldKeysApi): Promise<void> {
  const keys = await api.list(token)
  const outcome = await removeKeys(keys, { revoke: api.revoke, check: (id) => api.check(token, id) })
  if (outcome.kind !== 'done') throw new Error(outcomeLine(outcome))
}

type OldKey = { managedAddress: string; sessionKeyAddress: string; authorizationUid: string }

/**
 * The key a renew replaced, for the runner to remove as Disconnect would, or null. A revoked grant
 * is never one: the server revoked it when it stopped using the key, and `remove_old_key` or the
 * band takes it off (0301, 0313), or the owner's Disconnect already did. Revoking it again would be
 * a second wallet prompt that fails.
 */
export function oldKeyToRevoke(
  before: FeedAutomationGrantResponse | null,
  after: Pick<FeedAutomationGrantResponse, 'sessionKeyAddress'>,
): OldKey | null {
  if (!before || before.status === 'revoked') return null
  const { managedAddress, sessionKeyAddress, authorizationUid } = before
  if (!managedAddress || !sessionKeyAddress || !authorizationUid) return null
  if (after.sessionKeyAddress?.toLowerCase() === sessionKeyAddress.toLowerCase()) return null
  return { managedAddress, sessionKeyAddress, authorizationUid }
}

export type TurnFeedsOnApi = {
  get: (token: string, pipelineId: number) => Promise<FeedPipelineResponse | null>
  turnOn: (token: string, pipeline: FeedPipelineResponse) => Promise<unknown>
}

/**
 * `turn_feeds_on` (0313): Turn on for each named feed in turn. One already on, or deleted, is
 * skipped. The first that fails stops the step with its name; the feeds before it stay on.
 */
export async function turnFeedsOn(token: string, feeds: Feed[], api: TurnFeedsOnApi): Promise<void> {
  for (const feed of feeds) {
    try {
      const pipeline = await api.get(token, feed.pipelineId)
      if (!pipeline || pipeline.enabled) continue
      await api.turnOn(token, pipeline)
    } catch (err) {
      // Deleted between the read and the write: what the owner did is the answer.
      if (err instanceof ApiError && err.status === 404) continue
      throw new Error(`${feed.name}: ${message(err)}`)
    }
  }
}

/** Steps that sign with the owner's account wait for one rather than failing. */
const NEEDS_WALLET: SupportActionKey[] = ['remove_old_key', 'renew_automation']

export function createSupportRequestRun(
  deps: SupportRequestDeps,
): RunDefinition<SupportRequestInput, SupportRequestOutput> {
  return defineRun({
    kind: SUPPORT_REQUEST_KIND,
    version: 1,
    async run(ctx, input: SupportRequestInput): Promise<SupportRequestOutput> {
      const token = await ctx.need<string>('session')
      let requestDone = false

      for (const action of input.actions) {
        if (NEEDS_WALLET.includes(action.key)) await ctx.need('wallet')
        const outcome = await ctx.step(
          action.key,
          action.key === 'renew_automation'
            ? { onResume: { reconcile: () => reconcileRenew(token, input.requestId, deps) } }
            : action.key === 'remove_old_key'
              ? { onResume: { reconcile: () => reconcileRemoval(token, input.requestId, deps) } }
              : { onResume: 'repeat' },
          async () => {
            try {
              if (action.key === 'remove_old_key') await deps.removeOldKeys(token)
              else if (action.key === 'renew_automation') await deps.renew(token)
              else if (action.key === 'turn_feeds_on') await deps.turnFeedsOn(token, action.feeds ?? [])
              else if (action.key === 'retry_failed') await deps.retry(token, action.runs ?? [])
              else await deps.supportAccessOn(token)
            } catch (err) {
              // Staff see why on the request; the run fails here and Try again starts from this action.
              await deps.report(token, input.requestId, action.key, { ok: false, error: message(err) }).catch(() => {})
              throw err
            }
            const answer = await deps.report(token, input.requestId, action.key, { ok: true })
            if (!answer.done) {
              throw new Error(`${action.failed}. PermaPress can’t see it done yet.`)
            }
            return answer
          },
        )
        requestDone = outcome.requestDone || requestDone
      }
      return { requestDone }
    },
  })
}

const CARD_WAITING: Record<string, string> = {
  wallet: 'Waiting for your account',
  session: 'Waiting for you to sign in',
}

function actionOf(input: SupportRequestInput, key: string | null | undefined) {
  return input.actions.find((action) => action.key === key)
}

/** The run as a Running card row (0262), or null once it ended before this page load or was dismissed. */
export function supportRequestCardRun(
  run: RunRow & Partial<Pick<RunView, 'heldBy' | 'steps'>>,
  loadedAt: number,
): CardRun | null {
  if (run.dismissedAt) return null
  const live = isLive(run.status)
  if (!live && run.updatedAt < loadedAt) return null
  const input = supportRequestInput(run)
  const action = actionOf(input, stepAt(run))
  const base = {
    key: `run:${run.id}`,
    name: 'Support request',
    href: '/support-request',
    needs: 'tab' as const,
    startedAt: run.createdAt,
    elsewhere: run.heldBy === 'other-tab',
  }
  if (run.status === 'waiting' && run.waitingFor === WAITING_FOR_ANSWER) {
    return { ...base, phase: 'failed', line: 'Couldn’t tell whether automation reconnected. Open it to check.' }
  }
  if (run.status === 'waiting') {
    return { ...base, phase: 'live', line: CARD_WAITING[run.waitingFor ?? ''] ?? 'Waiting' }
  }
  if (live) {
    return {
      ...base,
      phase: 'live',
      step: action?.doing ?? 'Starting',
      since: run.currentStep?.startedAt ?? run.updatedAt,
    }
  }
  if (run.status === 'completed') return { ...base, phase: 'done', line: 'Done' }
  if (run.status === 'stopped') return { ...base, phase: 'failed', line: 'Couldn’t finish: stopped.' }
  if (run.status === 'interrupted') return { ...base, phase: 'failed', line: 'Couldn’t finish. Open it to try again.' }
  return { ...base, phase: 'failed', line: action?.failed ?? 'Couldn’t finish' }
}

/** Where each action stands in a run, for the modal's rows (0242). */
export type ActionState = 'waiting' | 'running' | 'done' | 'failed'

export function actionStates(
  run: (Pick<RunRow, 'status' | 'waitingFor' | 'input'> & RunPlace) | null,
  actions: SupportRequestAction[],
): Record<string, ActionState> {
  const states: Record<string, ActionState> = {}
  const ran = (run?.input as SupportRequestInput | undefined)?.actions.map((action) => action.key) ?? []
  const at = run ? stepAt(run) : undefined
  let atIndex = at ? ran.indexOf(at as SupportActionKey) : -1
  if (!at && run && isLive(run.status)) {
    // Between two steps, or waiting before one: the run is at the first action it hasn't finished.
    const finished = new Set(run.steps?.filter((step) => step.status === 'completed').map((step) => step.key))
    const next = ran.findIndex((key) => !finished.has(key))
    atIndex = next < 0 ? ran.length : next
  }
  for (const action of actions) {
    const index = ran.indexOf(action.key)
    if (action.done || (run?.status === 'completed' && index >= 0)) states[action.key] = 'done'
    else if (!run || index < 0) states[action.key] = 'waiting'
    else if (index < atIndex) states[action.key] = 'done'
    else if (index > atIndex) states[action.key] = 'waiting'
    else if (run.status === 'failed' || run.status === 'stopped' || run.status === 'interrupted') states[action.key] = 'failed'
    else if (run.status === 'waiting' && run.waitingFor === WAITING_FOR_ANSWER) states[action.key] = 'failed'
    else states[action.key] = 'running'
  }
  return states
}
