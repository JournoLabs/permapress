import { useSyncExternalStore } from 'react'
import { deleteFeedPipeline, type FeedPipelineResponse } from '~/helpers/autoPublishApi'
import { clearFeedMapDraft, clearFeedMapDraftsForPipeline } from '~/helpers/feedMapDraft'
import {
  deletedToast,
  deleteFailedFact,
  deleteRefusedFact,
  deletingToast,
} from '~/helpers/feedPipelineFacts'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { ApiError } from '~/helpers/permapressApi'
import { delayedCommitOpen, delayedCommitToast, outcomeToast } from '~/helpers/toast'

/**
 * Deleting an auto-publish or a draft (0158). The state lives outside the routes because the feed
 * map page closes onto the list as the window starts: the list strikes what is `pending` and
 * drops what is `gone`, whatever a read that was already running brings back.
 */
type Deletes = { pending: ReadonlySet<string>; gone: ReadonlySet<string> }

let deletes: Deletes = { pending: new Set(), gone: new Set() }
const listeners = new Set<() => void>()

function update(key: string, change: 'start' | 'undo' | 'gone') {
  const pending = new Set(deletes.pending)
  const gone = new Set(deletes.gone)
  if (change === 'start') pending.add(key)
  else pending.delete(key)
  if (change === 'gone') gone.add(key)
  deletes = { pending, gone }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAutoPublishDeletes(): Deletes {
  return useSyncExternalStore(subscribe, () => deletes)
}

export const pipelineDeleteKey = (pipelineId: number) => `pipeline:${pipelineId}`
export const draftDeleteKey = (draftId: string) => `draft:${draftId}`

/** A second delete commits the first, and the first's outcome mustn't then commit the second. */
function outcome(text: string) {
  if (!delayedCommitOpen()) outcomeToast(text)
}

export function startDeletePipeline({
  ensureSession,
  walletLower,
  pipeline,
  title,
}: {
  ensureSession: () => Promise<string | null>
  walletLower: string
  pipeline: Pick<FeedPipelineResponse, 'id' | 'enabled'>
  title: string
}): void {
  const key = pipelineDeleteKey(pipeline.id)
  update(key, 'start')
  delayedCommitToast({
    text: deletingToast(title),
    undone: () => update(key, 'undo'),
    commit: async () => {
      try {
        // Asked for now, not at the click: a session can end while the toast drains.
        const token = await ensureSession()
        if (!token) throw new Error('Sign in to billing to delete it')
        await deleteFeedPipeline(token, pipeline.id)
      } catch (err) {
        update(key, 'undo')
        const refused = err instanceof ApiError && err.status === 409
        throw new Error(
          refused
            ? deleteRefusedFact(title, err.message)
            : deleteFailedFact(title, formatPublishFailureMessage(err)),
        )
      }
      clearFeedMapDraftsForPipeline(walletLower, pipeline.id)
      update(key, 'gone')
      outcome(deletedToast({ wasOn: pipeline.enabled }))
    },
  })
}

export function startDeleteDraft({
  walletLower,
  draftId,
}: {
  walletLower: string
  draftId: string
}): void {
  const key = draftDeleteKey(draftId)
  update(key, 'start')
  delayedCommitToast({
    text: 'Deleting draft…',
    undone: () => update(key, 'undo'),
    commit: async () => {
      clearFeedMapDraft(walletLower, draftId)
      update(key, 'gone')
      outcome('Draft deleted.')
    },
  })
}
