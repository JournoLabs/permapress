import {
  defineRun,
  type ReconcileAnswer,
  type RunDefinition,
  type RunRow,
  type RunView,
  type StepRow,
  WAITING_FOR_ANSWER,
} from 'durable-runs'
import type { FieldMapping, MappingDocument } from '@seedprotocol/mapping'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import {
  runFeedMapFirstPublish,
  type FeedMapConfirmCopy,
  type FeedMapConfirmRun,
  type FeedMapPersistIntent,
  type FeedMapPublishRecord,
} from '~/helpers/feedMapFirstPublish'
import type { UnassignedAuthor } from '~/helpers/unassignedAuthor'
import type { PublishWhen } from '~/helpers/feedMapWhen'
import type { CardRun } from '~/helpers/runningCard'

/**
 * Save or Turn on from the feed map (0122, 0150), as a durable run: each draft record is published,
 * the grant enrolled and the pipeline written, above the routes (0262). Closing the tab at any step
 * ends in one pipeline and no record published twice by this run. Seed keeps its own publish run
 * and restore; a double attestation inside one is Seed's to close
 * ("Change request: a publish must not send its attestation transaction twice").
 */
export type FeedMapCloseInput = {
  intent: FeedMapPersistIntent
  records: FeedMapPublishRecord[]
  mappings: FieldMapping[]
  publicationSeedUid: string
  publicationNamed: boolean
  /** Absent keeps the stored name; null clears it, for a new choice that has none. */
  publicationName?: string | null
  unassignedAuthor: UnassignedAuthor
  publishWhen: PublishWhen
  feedUrl: string
  /** Null for a new feed. */
  pipelineId: number | null
  /** Names the create, so a repeat finds the pipeline the first try made. */
  draftId: string
  /** Whose draft to clear once it's a pipeline. */
  walletLower: string
  /** Support never enrolls: the grant is the owner's to sign (0219). */
  support: boolean
  /** What the confirm showed, so a page opened later can show it again. */
  confirm: FeedMapConfirmCopy | null
}

export type FeedMapCloseOutput = {
  publicationSeedUid: string
  pipelineId: number | undefined
  saved: FeedPipelineResponse
  unassignedAuthor?: UnassignedAuthor
  mappingDocument: MappingDocument
  enabled: boolean
  published: FeedMapPublishRecord[]
}

export type PublishState = {
  seedUid?: string
  /**
   * `live`: Seed is running it, or hasn't restored it yet. `waitingForRetry`: it stopped attesting,
   * and a transaction may have landed. `completed`: its uid is on the way. `none`: no attestation
   * step was reached that this run can't repeat.
   */
  process: 'none' | 'live' | 'waitingForRetry' | 'completed'
}

export type FeedMapCloseDeps = {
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
  enroll: (token: string) => Promise<unknown>
  savePipeline: (
    token: string,
    input: FeedMapCloseInput,
    write: {
      publicationSeedUid: string
      mappingDocument: MappingDocument
      publishWhen?: PublishWhen
      unassignedAuthor?: UnassignedAuthor
      enabled: boolean
    },
  ) => Promise<FeedPipelineResponse>
  clearDraft: (input: FeedMapCloseInput) => void
  sleep: (ms: number) => Promise<void>
}

export const FEED_MAP_CLOSE_KIND = 'feed-map-close'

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
  deps: Pick<FeedMapCloseDeps, 'publishState' | 'retryPublish' | 'restoreGaveUp' | 'sleep'>,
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

export function createFeedMapCloseRun(deps: FeedMapCloseDeps): RunDefinition<FeedMapCloseInput, FeedMapCloseOutput> {
  return defineRun({
    kind: FEED_MAP_CLOSE_KIND,
    version: 1,
    async run(ctx, input: FeedMapCloseInput): Promise<FeedMapCloseOutput> {
      await ctx.need('seed')
      const token = await ctx.need<string>('session')
      const enrolls = input.intent === 'turnOn' && !input.support
      const publishes = input.records.some((record) => !record.seedUid)
      const account = publishes || enrolls ? await ctx.need('wallet') : null

      const result = await runFeedMapFirstPublish<FeedPipelineResponse>({
        intent: input.intent,
        records: input.records,
        mappings: input.mappings,
        publicationSeedUid: input.publicationSeedUid,
        publicationNamed: input.publicationNamed,
        unassignedAuthor: input.unassignedAuthor,
        publishWhen: input.publishWhen,
        publishOne: (record, publicationSeedUid) =>
          ctx.step(
            `publish:${record.seedLocalId}`,
            { onResume: { reconcile: () => reconcilePublish(record, deps) } },
            () => deps.publishRecord(record, account, publicationSeedUid),
          ),
        enroll: enrolls
          ? async () => {
              await ctx.step('enroll', { onResume: 'repeat' }, async () => {
                await deps.enroll(token)
              })
            }
          : undefined,
        upsertPipeline: (write) =>
          ctx.step('pipeline', { onResume: 'repeat' }, () => deps.savePipeline(token, input, write)),
      })
      await ctx.step('draft', { onResume: 'repeat' }, () => deps.clearDraft(input))

      return {
        publicationSeedUid: result.publicationSeedUid,
        pipelineId: result.pipelineId,
        saved: result.saved,
        unassignedAuthor: result.unassignedAuthor,
        mappingDocument: result.mappingDocument,
        enabled: result.enabled,
        published: result.published,
      }
    },
  })
}

const WAITING_NOTES: Record<string, string> = {
  wallet: 'Waiting for your account. Connect it and this carries on.',
  session: 'Waiting for you to sign in. Sign in and this carries on.',
}

/** Any feed map run that publishes records under `publish:<seedLocalId>` steps. */
type PublishesRecords = { records: FeedMapPublishRecord[] }

function recordOf(input: PublishesRecords, key: string | undefined): FeedMapPublishRecord | undefined {
  if (!key?.startsWith('publish:')) return undefined
  return input.records.find((record) => record.seedLocalId === key.slice('publish:'.length))
}

/** The record a run is publishing now, as the chip and the confirm name it. */
export function closeProgress(run: Pick<RunRow, 'input' | 'currentStep' | 'failedStep'>) {
  const input = run.input as unknown as PublishesRecords
  const record = recordOf(input, run.currentStep?.key ?? run.failedStep ?? undefined)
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
  run: RunRow
  steps: StepRow[]
  hidden: boolean
  /** The live publish step, where a failure stopped. */
  publishStepIndex: number
  closingStepIndex: number
  words: ConfirmWords
}): FeedMapConfirmRun {
  const { run, steps, hidden, publishStepIndex, closingStepIndex, words } = input
  const kept = run.input as unknown as PublishesRecords
  const key = run.currentStep?.key ?? run.failedStep ?? undefined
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

/** The close run's confirm (0242). */
export function confirmRunOf(input: Omit<Parameters<typeof confirmRunFrom>[0], 'words'>): FeedMapConfirmRun {
  const close = input.run.input as unknown as FeedMapCloseInput
  const turningOn = close.intent === 'turnOn'
  const enabled = (input.run.output as unknown as FeedMapCloseOutput | undefined)?.enabled
  return confirmRunFrom({
    ...input,
    words: {
      closingKeys: ['enroll', 'pipeline', 'draft'],
      closingStep: turningOn ? 'Turning on' : 'Saving the feed',
      closingFailure: turningOn ? 'Couldn’t turn on' : 'Couldn’t save the feed',
      doneNote: enabled ? 'Saved and turned on.' : 'Saved · paused. Turn on when you want new items published.',
      interruptedNote: 'Nothing else will change until you save again.',
    },
  })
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
  run: RunRow & Partial<Pick<RunView, 'heldBy'>>,
  loadedAt: number,
  words: CardWords,
): CardRun | null {
  if (run.dismissedAt) return null
  const live = run.status === 'pending' || run.status === 'running' || run.status === 'waiting'
  if (!live && run.updatedAt < loadedAt) return null
  const input = run.input as unknown as PublishesRecords & { publicationName?: string | null }
  const key = run.currentStep?.key ?? run.failedStep ?? undefined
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

/** The close run as a Running card row (0262). */
export function feedMapCardRun(run: RunRow & Partial<Pick<RunView, 'heldBy'>>, loadedAt: number): CardRun | null {
  const input = run.input as unknown as FeedMapCloseInput
  const turningOn = input.intent === 'turnOn'
  const enabled = (run.output as unknown as FeedMapCloseOutput | undefined)?.enabled
  return feedMapRunCardRow(run, loadedAt, {
    href: input.pipelineId ? `/auto-publish/${input.pipelineId}` : `/auto-publish/draft/${input.draftId}`,
    liveStep: (key) => (turningOn ? 'Turning on' : key ? 'Saving the feed' : 'Starting'),
    done: enabled ? 'Saved and turned on' : 'Saved · paused',
    failed: turningOn ? 'Couldn’t turn on' : 'Couldn’t save the feed',
    interrupted: 'Couldn’t finish. Save again to finish it.',
  })
}
