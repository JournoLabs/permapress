import {
  isLive,
  type ReconcileAnswer,
  type RunRow,
  type RunView,
  type StepRow,
  WAITING_FOR_ANSWER,
} from 'durable-runs'
import type { FeedMapConfirmRun, FeedMapPublishRecord } from '~/helpers/feedMapFirstPublish'
import type { CardRun } from '~/helpers/runningCard'
import { stepAt, type RunPlace } from '~/services/runs/stepAt'

/**
 * What the feed map's two runs share, Save or Turn on (`feedMapCloseRun`) and assigning a name
 * (`feedMapAuthorsRun`): publishing draft records, and how the confirm and the Running card read a run.
 */
export type PublishState = {
  seedUid?: string
  /**
   * `live`: Seed is running it, or hasn't restored it yet. `waitingForRetry`: it stopped attesting,
   * and a transaction may have landed. `completed`: its uid is on the way. `none`: no attestation
   * step was reached that this run can't repeat.
   */
  process: 'none' | 'live' | 'waitingForRetry' | 'completed'
}

/** Publishing one draft record, and finding out whether an earlier try landed. */
export type PublishRecordDeps = {
  publishState: (record: FeedMapPublishRecord) => Promise<PublishState>
  /** Asks Seed to look at a run waiting for Retry again (`PublishManager.retryAttestations`). */
  retryPublish: (record: FeedMapPublishRecord) => void
  /** Seed's restore failed, or couldn't read this record's saved publish, so a `live` row isn't running. */
  restoreGaveUp: (record: FeedMapPublishRecord) => boolean
  /** A stand-in is first pointed at `publicationSeedUid`, which keeps it (0246). */
  publishRecord: (
    record: FeedMapPublishRecord,
    account: unknown,
    publicationSeedUid: string | undefined,
  ) => Promise<{ seedUid: string }>
  sleep: (ms: number) => Promise<void>
}

const SETTLE_POLL_MS = 2000
/** Five minutes for a running publish to finish. A restore that gave up ends the wait sooner. */
const SETTLE_POLLS = 150

/**
 * Whether a record's publish landed. Anything short of a clear no answers `unknown`. A run waiting
 * for Retry is retried once: Seed reads the open attempt from the chain and records a landed one
 * without sending, so a second look can settle it.
 */
export async function reconcilePublish(
  record: FeedMapPublishRecord,
  deps: Omit<PublishRecordDeps, 'publishRecord'>,
): Promise<ReconcileAnswer<{ seedUid: string }>> {
  let retried = false
  for (let poll = 0; poll < SETTLE_POLLS; poll += 1) {
    const { seedUid, process } = await deps.publishState(record)
    if (seedUid) return { happened: true, result: { seedUid } }
    if (process === 'none') return { happened: false }
    if (process === 'waitingForRetry') {
      if (retried) return { happened: 'unknown' }
      retried = true
      deps.retryPublish(record)
    } else if (process === 'live' && deps.restoreGaveUp(record)) {
      return { happened: 'unknown' }
    }
    await deps.sleep(SETTLE_POLL_MS)
  }
  return { happened: 'unknown' }
}

const WAITING_NOTES: Record<string, string> = {
  wallet: 'Waiting for your account. Connect it and this carries on.',
  session: 'Waiting for you to sign in. Sign in and this carries on.',
}

/** Any feed map run that publishes records under `publish:<seedLocalId>` steps. */
type PublishesRecords = { records: FeedMapPublishRecord[]; publicationName?: string | null }

const recordsInputOf = (run: Pick<RunRow, 'input'>) => run.input as unknown as PublishesRecords

function recordOf(input: PublishesRecords, key: string | undefined): FeedMapPublishRecord | undefined {
  if (!key?.startsWith('publish:')) return undefined
  return input.records.find((record) => record.seedLocalId === key.slice('publish:'.length))
}

/** The record a run is publishing, or stopped at, as the chip and the confirm name it. */
export function closeProgress(run: Pick<RunRow, 'input'> & RunPlace) {
  const input = recordsInputOf(run)
  const record = recordOf(input, stepAt(run))
  if (!record) return null
  const unsealed = input.records.filter((entry) => !entry.seedUid)
  return { index: unsealed.indexOf(record) + 1, total: unsealed.length, record }
}

/** What a feed map run's confirm says about its closing write, the steps after the publishes. */
export type ConfirmWords = {
  closingKeys: string[]
  closingStep: string
  closingFailure: string
  doneNote: string
  /** The sentence after "This stopped partway." */
  interruptedNote: string
}

/** The confirm's run, from the row and its journal (0242), in the words of the run's kind. */
export function confirmRunFrom(input: {
  run: RunRow & RunPlace
  steps: StepRow[]
  hidden: boolean
  /** The live publish step, where a failure stopped. */
  publishStepIndex: number
  closingStepIndex: number
  words: ConfirmWords
}): FeedMapConfirmRun {
  const { run, steps, hidden, publishStepIndex, closingStepIndex, words } = input
  const kept = recordsInputOf(run)
  const key = stepAt(run)
  const closing = key !== undefined && words.closingKeys.includes(key)
  const base = {
    progress: closeProgress(run),
    published: [
      ...kept.records.filter((record) => record.seedUid).map((record) => record.seedLocalId),
      ...steps
        .filter((step) => step.status === 'completed' && step.key.startsWith('publish:'))
        .map((step) => step.key.slice('publish:'.length)),
    ],
    closingStep: words.closingStep,
    closing,
    closingFailure: words.closingFailure,
    hidden,
  }
  const stopped = { ...base, state: 'failed' as const, hidden: false }
  const failedStep = closing ? closingStepIndex : publishStepIndex

  if (run.status === 'completed') return { ...base, state: 'done', doneNote: words.doneNote }
  if (run.status === 'failed') return { ...stopped, failedStep, error: run.error?.message ?? 'This didn’t finish.' }
  if (run.status === 'interrupted') {
    return { ...stopped, failedStep, error: `This stopped partway. ${words.interruptedNote}` }
  }
  if (run.status === 'stopped') return { ...stopped, failedStep, error: 'Stopped.' }
  if (run.status === 'waiting' && run.waitingFor === WAITING_FOR_ANSWER) {
    const name = recordOf(kept, key)?.name ?? 'This record'
    return {
      ...stopped,
      failedStep,
      error: `${name} may already be published, so it wasn’t sent again. Try again checks once more.`,
    }
  }
  const waitingOn = run.status === 'waiting' ? WAITING_NOTES[run.waitingFor ?? ''] : undefined
  return { ...base, state: 'running', ...(waitingOn ? { waitingOn } : {}) }
}

const CARD_WAITING: Record<string, string> = {
  wallet: 'Waiting for your account',
  session: 'Waiting for you to sign in',
}

/** What a feed map run's Running card row says, for the lines that differ by kind. */
export type CardWords = {
  href: string
  /** The live step once no record is publishing: `key` is the step at work, if any. */
  liveStep: (key: string | undefined) => string
  done: string
  failed: string
  interrupted: string
}

/**
 * A feed map run as a Running card row (0262), or null once it ended before this page load or was
 * dismissed.
 */
export function feedMapRunCardRow(
  run: RunRow & Partial<Pick<RunView, 'heldBy' | 'steps'>>,
  loadedAt: number,
  words: CardWords,
): CardRun | null {
  if (run.dismissedAt) return null
  const live = isLive(run.status)
  if (!live && run.updatedAt < loadedAt) return null
  const input = recordsInputOf(run)
  const key = stepAt(run)
  const record = recordOf(input, key)
  const base = {
    key: `run:${run.id}`,
    name: input.publicationName || 'Feed map',
    href: words.href,
    needs: 'tab' as const,
    startedAt: run.createdAt,
    elsewhere: run.heldBy === 'other-tab',
  }
  if (run.status === 'waiting' && run.waitingFor === WAITING_FOR_ANSWER) {
    return { ...base, phase: 'failed', line: `Couldn’t tell whether ${record?.name ?? 'a record'} published. Open it to check.` }
  }
  if (run.status === 'waiting') {
    return { ...base, phase: 'live', line: CARD_WAITING[run.waitingFor ?? ''] ?? 'Waiting' }
  }
  if (live) {
    const step = record ? `Publishing ${record.name}` : words.liveStep(key)
    return { ...base, phase: 'live', step, since: run.currentStep?.startedAt ?? run.updatedAt }
  }
  if (run.status === 'completed') return { ...base, phase: 'done', line: words.done }
  if (run.status === 'interrupted') return { ...base, phase: 'failed', line: words.interrupted }
  if (run.status === 'stopped') return { ...base, phase: 'failed', line: 'Couldn’t finish: stopped.' }
  return { ...base, phase: 'failed', line: record ? `Couldn’t publish ${record.name}` : words.failed }
}
