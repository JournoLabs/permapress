import { revokePublishAutomation } from '@seedprotocol/publish/thirdweb'
import {
  checkKeyToRemove,
  fetchAutomationGrant,
  fetchFeedPipeline,
  fetchKeysToRemove,
  retryFeedRun,
  upsertFeedPipeline,
} from '~/helpers/autoPublishApi'
import { updateSupportAccess } from '~/helpers/billingApi'
import { enrollAutomation } from '~/helpers/enrollAutomation'
import { parsePublishWhen } from '~/helpers/feedMapWhen'
import { loadRevokeSdk, revokeFor } from '~/helpers/keyRemoval'
import { ApiError } from '~/helpers/permapressApi'
import { fetchSupportRequest, reportSupportAction } from '~/helpers/supportRequestApi'
import {
  oldKeyToRevoke,
  removeOldKeys,
  turnFeedsOn,
  type SupportRequestDeps,
} from '~/services/supportRequest/supportRequestRun'

export const supportRequestDeps: SupportRequestDeps = {
  async removeOldKeys(token) {
    const sdk = await loadRevokeSdk()
    await removeOldKeys(token, {
      list: fetchKeysToRemove,
      revoke: (key) => revokeFor(key, sdk),
      check: checkKeyToRemove,
    })
  },

  async renew(token) {
    const before = await fetchAutomationGrant(token).catch(() => null)
    const after = await enrollAutomation(token)
    const old = oldKeyToRevoke(before, after)
    if (!old) return { oldKeyRemoved: null }
    // Enrolling rotates the server's key without touching the account (0261), so the old key goes
    // here, as Disconnect removes one. The new key works either way, so a failed revoke is logged,
    // not a failed step.
    try {
      await revokePublishAutomation(old)
      return { oldKeyRemoved: true }
    } catch (err) {
      console.warn('[support-request] Couldn’t remove the old automation key', err)
      return { oldKeyRemoved: false }
    }
  },

  async turnFeedsOn(token, feeds) {
    await turnFeedsOn(token, feeds, {
      get: fetchFeedPipeline,
      // Turn on's write: PUT replaces the pipeline, so it sends what is stored with `enabled: true`.
      // Absent author and publication fields keep what the server has.
      turnOn: (t, pipeline) =>
        upsertFeedPipeline(t, pipeline.id, {
          feedUrl: pipeline.feedUrl,
          mappingDocument: pipeline.mappingDocument,
          publishWhen: parsePublishWhen(pipeline.publishWhen),
          enabled: true,
        }),
    })
  },

  async retry(token, runs) {
    for (const { pipelineId, runId } of runs) {
      try {
        await retryFeedRun(token, pipelineId, runId)
      } catch (err) {
        // 409: already queued or no longer failed, which is what a repeat finds.
        if (!(err instanceof ApiError && err.status === 409)) throw err
      }
    }
  },

  async supportAccessOn(token) {
    await updateSupportAccess(token, { enabled: true })
  },

  report: reportSupportAction,

  async actionDone(token, requestId, key) {
    const request = await fetchSupportRequest(token)
    if (!request || request.id !== requestId) return true
    const action = request.actions.find((entry) => entry.key === key)
    return action ? action.done : null
  },
}
