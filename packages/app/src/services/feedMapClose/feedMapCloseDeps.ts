import { PublishManager } from '@seedprotocol/publish'
import { BaseDb, findOpenPublishAttempts, publishProcesses, seeds, type IItem } from '@seedprotocol/sdk'
import { and, desc, eq } from 'drizzle-orm'
import type { Account } from 'thirdweb/wallets'
import { isRecoverableAttestationRecord } from '~/components/PublishProcess/publishRunSteps'
import { createFeedPipeline, putFeedAuthors, upsertFeedPipeline } from '~/helpers/autoPublishApi'
import { enrollAutomation } from '~/helpers/enrollAutomation'
import { clearFeedMapDraft } from '~/helpers/feedMapDraft'
import type { FeedMapPublishRecord } from '~/helpers/feedMapFirstPublish'
import { HOLD_UNASSIGNED, unassignedAuthorBody } from '~/helpers/unassignedAuthor'
import { findItem } from '~/helpers/portfolioStore'
import {
  startFeedMapRecordPublish,
  waitForPublishSeedUid,
} from '~/helpers/startFeedMapRecordPublish'
import type { FeedMapAuthorsDeps } from '~/services/feedMapClose/feedMapAuthorsRun'
import type { FeedMapCloseDeps, PublishState } from '~/services/feedMapClose/feedMapCloseRun'

const MODEL_OF: Record<FeedMapPublishRecord['kind'], string> = {
  publication: 'Publication',
  identity: 'Identity',
}

function appDb() {
  const db = BaseDb.getAppDb()
  if (!db) throw new Error('The database isn’t ready')
  return db
}

async function storedSeedUid(seedLocalId: string): Promise<string | undefined> {
  const rows = await appDb()
    .select({ uid: seeds.uid })
    .from(seeds)
    .where(eq(seeds.localId, seedLocalId))
    .limit(1)
  return rows[0]?.uid?.trim() || undefined
}

async function publishState(record: FeedMapPublishRecord): Promise<PublishState> {
  const seedUid = await storedSeedUid(record.seedLocalId)
  if (seedUid) return { seedUid, process: 'completed' }
  const [row] = await appDb()
    .select({
      status: publishProcesses.status,
      persistedSnapshot: publishProcesses.persistedSnapshot,
      errorMessage: publishProcesses.errorMessage,
      errorStep: publishProcesses.errorStep,
    })
    .from(publishProcesses)
    .where(and(eq(publishProcesses.seedLocalId, record.seedLocalId)))
    .orderBy(desc(publishProcesses.updatedAt))
    .limit(1)
  if (row?.status === 'completed') return { process: 'completed' }
  // A stopped or interrupted run can leave its attempt open; publishing again would be refused
  // after uploading, and the attempt may have landed.
  if (!row || row.status !== 'in_progress') {
    const open = await findOpenPublishAttempts([record.seedLocalId])
    return { process: open.length > 0 ? 'waitingForRetry' : 'none' }
  }
  return { process: isRecoverableAttestationRecord(row) ? 'waitingForRetry' : 'live' }
}

export const feedMapCloseDeps: FeedMapCloseDeps = {
  publishState,
  retryPublish: (record) => PublishManager.retryAttestations(record.seedLocalId),
  restoreGaveUp: (record) => {
    const status = PublishManager.getRestoreStatus()
    return status.outcome === 'failed' || !!status.unreadableSeedLocalIds?.includes(record.seedLocalId)
  },
  publishRecord: async (record, account) => {
    const activeAccount = account as Account
    const item = (await findItem(MODEL_OF[record.kind], record.seedLocalId)) as IItem<any> | undefined
    if (!item) throw new Error(`Could not load ${record.name}.`)
    const started = await startFeedMapRecordPublish({
      item: item as never,
      activeAccount,
      getAddressForPublish: async () => activeAccount.address,
    })
    if (started.outcome === 'error') throw new Error(started.message)
    return waitForPublishSeedUid({
      publish: started.publish,
      seedLocalId: record.seedLocalId,
      name: record.name,
      getSeedUid: () => storedSeedUid(record.seedLocalId),
    })
  },
  enroll: (token) => enrollAutomation(token),
  savePipeline: (token, input, write) => {
    const body = {
      feedUrl: input.feedUrl,
      mappingDocument: write.mappingDocument,
      publishWhen: write.publishWhen,
      ...unassignedAuthorBody(write.unassignedAuthor ?? HOLD_UNASSIGNED),
      publicationName: input.publicationName,
      enabled: write.enabled,
    }
    return input.pipelineId
      ? upsertFeedPipeline(token, input.pipelineId, body)
      : createFeedPipeline(token, write.publicationSeedUid, input.draftId, body, { keepEnabled: input.support })
  },
  clearDraft: (input) => clearFeedMapDraft(input.walletLower, input.draftId),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

export const feedMapAuthorsDeps: FeedMapAuthorsDeps = {
  publishState,
  retryPublish: feedMapCloseDeps.retryPublish,
  restoreGaveUp: feedMapCloseDeps.restoreGaveUp,
  publishRecord: feedMapCloseDeps.publishRecord,
  writeAuthors: async (token, pipelineId, entries) => (await putFeedAuthors(token, pipelineId, entries)).pipeline,
  sleep: feedMapCloseDeps.sleep,
}
