import { defineRun, type RunDefinition, type RunRow, type RunView, type StepRow } from 'durable-runs'
import type { LookupEntry } from '@seedprotocol/mapping'
import type { HeldReleaseAsk } from '~/components/Feed/HeldReleaseDialog'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import type { FeedMapConfirmCopy, FeedMapConfirmRun, FeedMapPublishRecord } from '~/helpers/feedMapFirstPublish'
import type { CardRun } from '~/helpers/runningCard'
import {
  confirmRunFrom,
  feedMapRunCardRow,
  reconcilePublish,
  type PublishRecordDeps,
} from '~/services/feedMapClose/feedMapRunShared'
import type { RunPlace } from '~/services/runs/stepAt'

/**
 * Assigning a name to a draft identity on a saved feed (0185), as a durable run (0262): each draft
 * identity is published, then the authors entries are written under their uids. Ingest names a uid,
 * so the write waits for the publishes. Closing the tab at any step publishes no identity twice, and
 * the write lands once the run is back.
 */
export type FeedMapAuthorsInput = {
  pipelineId: number
  publicationName: string
  /** The feed's publication, which keeps a stand-in made here (0246). Absent on a run begun before those. */
  publicationSeedUid?: string
  records: FeedMapPublishRecord[]
  /** The entries as picked, naming a draft identity by its local id. */
  entries: LookupEntry[]
  /** The entries before the pick, so Cancel can put them back. */
  before: LookupEntry[]
  /** Items are held for a name these entries answer. */
  held: boolean
  /** The ask for those items, once the run is done (0248). */
  release: HeldReleaseAsk | null
  /** What the confirm showed, so a page opened later can show it again. */
  confirm: FeedMapConfirmCopy
}

export type FeedMapAuthorsOutput = {
  /** The entries as written, under uids. */
  entries: LookupEntry[]
  pipeline: FeedPipelineResponse
}

export type FeedMapAuthorsDeps = PublishRecordDeps & {
  /** A saved pipeline's entries, written at once and never pausing it (0185). */
  writeAuthors: (token: string, pipelineId: number, entries: LookupEntry[]) => Promise<FeedPipelineResponse>
}

/** An authors run's input and output. The engine keeps both as plain JSON, so their types are named here. */
export const authorsInputOf = (run: Pick<RunRow, 'input'>) => run.input as unknown as FeedMapAuthorsInput
/** Undefined until the run completes. */
export const authorsOutputOf = (run: Pick<RunRow, 'output'>) => run.output as unknown as FeedMapAuthorsOutput | undefined

export const FEED_MAP_AUTHORS_KIND = 'feed-map-authors'

/** The run's subject: one saved feed has one assignment at a time. */
export const feedMapAuthorsSubject = (pipelineId: number) => `feed-map-authors:${pipelineId}`

export function createFeedMapAuthorsRun(
  deps: FeedMapAuthorsDeps,
): RunDefinition<FeedMapAuthorsInput, FeedMapAuthorsOutput> {
  return defineRun({
    kind: FEED_MAP_AUTHORS_KIND,
    version: 1,
    async run(ctx, input: FeedMapAuthorsInput): Promise<FeedMapAuthorsOutput> {
      await ctx.need('seed')
      const token = await ctx.need<string>('session')
      const account = await ctx.need('wallet')

      const uids = new Map<string, string>()
      for (const record of input.records) {
        if (record.seedUid) {
          uids.set(record.seedLocalId, record.seedUid)
          continue
        }
        const { seedUid } = await ctx.step(
          `publish:${record.seedLocalId}`,
          { onResume: { reconcile: () => reconcilePublish(record, deps) } },
          () => deps.publishRecord(record, account, input.publicationSeedUid),
        )
        uids.set(record.seedLocalId, seedUid)
      }

      const entries = input.entries.map((entry) => ({
        ...entry,
        refs: entry.refs.map((ref) => uids.get(ref) ?? ref),
      }))
      // A PUT of the whole list, so writing it twice is the same as once.
      const pipeline = await ctx.step('authors', { onResume: 'repeat' }, () =>
        deps.writeAuthors(token, input.pipelineId, entries),
      )
      return { entries, pipeline }
    },
  })
}

const namesOf = (input: FeedMapAuthorsInput) => input.records.map((record) => record.name).join(', ')

/** The confirm's run (0242). */
export function authorsConfirmRunOf(input: {
  run: RunRow & RunPlace
  steps: StepRow[]
  hidden: boolean
  publishStepIndex: number
  closingStepIndex: number
}): FeedMapConfirmRun {
  const authors = authorsInputOf(input.run)
  const names = namesOf(authors)
  return confirmRunFrom({
    ...input,
    words: {
      closingKeys: ['authors'],
      closingStep: 'Saving the assignment',
      closingFailure: `Couldn’t assign ${names}`,
      doneNote: authors.held ? `Items held for ${names} wait in Runs.` : 'New items by this name will publish under it.',
      interruptedNote: 'Nothing else will change until you try again.',
    },
  })
}

/** The run as a Running card row (0262). */
export function authorsCardRun(run: RunRow & Partial<Pick<RunView, 'heldBy' | 'steps'>>, loadedAt: number): CardRun | null {
  const input = authorsInputOf(run)
  const names = namesOf(input)
  return feedMapRunCardRow(run, loadedAt, {
    href: `/auto-publish/${input.pipelineId}`,
    liveStep: (key) => (key ? 'Saving the assignment' : 'Starting'),
    done: `Published ${names}`,
    failed: `Couldn’t assign ${names}`,
    interrupted: 'Couldn’t finish. Open the feed to try again.',
  })
}
