import { defineRun, type RunDefinition, type RunRow, type RunView } from 'durable-runs'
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
import {
  confirmRunFrom,
  feedMapRunCardRow,
  reconcilePublish,
  type PublishRecordDeps,
} from '~/services/feedMapClose/feedMapRunShared'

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

export type FeedMapCloseDeps = PublishRecordDeps & {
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
}

/** A close run's input and output. The engine keeps both as plain JSON, so their types are named here. */
export const closeInputOf = (run: Pick<RunRow, 'input'>) => run.input as unknown as FeedMapCloseInput
/** Undefined until the run completes. */
export const closeOutputOf = (run: Pick<RunRow, 'output'>) => run.output as unknown as FeedMapCloseOutput | undefined

export const FEED_MAP_CLOSE_KIND = 'feed-map-close'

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

/** The close run's confirm (0242). */
export function confirmRunOf(input: Omit<Parameters<typeof confirmRunFrom>[0], 'words'>): FeedMapConfirmRun {
  const close = closeInputOf(input.run)
  const turningOn = close.intent === 'turnOn'
  const enabled = closeOutputOf(input.run)?.enabled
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

/** The close run as a Running card row (0262). */
export function feedMapCardRun(run: RunRow & Partial<Pick<RunView, 'heldBy' | 'steps'>>, loadedAt: number): CardRun | null {
  const input = closeInputOf(run)
  const turningOn = input.intent === 'turnOn'
  const enabled = closeOutputOf(run)?.enabled
  return feedMapRunCardRow(run, loadedAt, {
    href: input.pipelineId ? `/auto-publish/${input.pipelineId}` : `/auto-publish/draft/${input.draftId}`,
    liveStep: (key) => (turningOn ? 'Turning on' : key ? 'Saving the feed' : 'Starting'),
    done: enabled ? 'Saved and turned on' : 'Saved · paused',
    failed: turningOn ? 'Couldn’t turn on' : 'Couldn’t save the feed',
    interrupted: 'Couldn’t finish. Save again to finish it.',
  })
}
