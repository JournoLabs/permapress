import { useCallback, useEffect, useState } from 'react'
import type { Item } from '@seedprotocol/sdk'
import type { Account } from 'thirdweb/wallets'
import type { PublishMode } from '@seedprotocol/publish'
import type { PublishRefusal } from '~/helpers/startPublish'
import { runPublish, type PatchGuard } from '~/helpers/runPublish'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import {
  formatPublishErrorForLog,
  getPublishEnvironmentSnapshot,
  logPublishDebug,
} from '~/helpers/publishDebugLog'
import { perfSpan } from '~/helpers/perfProfile'

type UsePublishHandlerParams = {
  item: Item<any> | null | undefined
  modelName: string
  seedLocalId: string
  activeAccount: Account | null | undefined
  getAddressForPublish: () => Promise<string | null>
  isPublishActive: boolean
  onPublishStarted?: () => void
  patchGuard?: PatchGuard
  /** A patch Publish would send nothing: the item is published and has no pending changes. */
  patchBlockedByNoPending?: boolean
  /** Brings derived values up to date before anything is read for upload (a Post's archive, 0174). */
  beforePublish?: (item: Item<any>) => Promise<void>
  /**
   * Published related items with edits, each published (as a patch) and waited for before the item.
   * The SDK's Publish carries related drafts only (0205, seed-publish-dirty-graph.md).
   */
  publishFirst?: Item<any>[]
}

export function usePublishHandler({
  item,
  modelName,
  seedLocalId,
  activeAccount,
  getAddressForPublish,
  isPublishActive,
  onPublishStarted,
  patchGuard,
  patchBlockedByNoPending,
  beforePublish,
  publishFirst,
}: UsePublishHandlerParams) {
  const [publishError, setPublishError] = useState<PublishRefusal | null>(null)
  const [publishErrorDetail, setPublishErrorDetail] = useState<string | null>(null)
  /** True from click until handlePublish finishes, or until the machine is active. */
  const [isPublishStarting, setIsPublishStarting] = useState(false)

  useEffect(() => {
    if (isPublishActive) {
      setIsPublishStarting(false)
    }
  }, [isPublishActive])

  const handlePublish = useCallback(
    async (publishMode: PublishMode, upload?: { confirmUpload?: boolean }) => {
      setPublishError(null)
      setPublishErrorDetail(null)
      setIsPublishStarting(true)
      let keepStartingUntilMachineActive = false
      // Click to the machine starting (or the reason it didn't); the machine's own states are
      // traced on the page as `edit.publishValue`.
      const endHandle = perfSpan(`publish.handle(${modelName})`, { publishMode, publishFirst: publishFirst?.length ?? 0 })
      let perfOutcome = 'returned'

      const effectiveSeedLocalId =
        seedLocalId || (item as { seedLocalId?: string }).seedLocalId || ''

      logPublishDebug('start', {
        modelName,
        publishMode,
        seedLocalId: effectiveSeedLocalId || null,
        isPublishActive,
        patchGuard: patchGuard ?? null,
        env: getPublishEnvironmentSnapshot(),
        activeAccountAddress: activeAccount?.address ?? null,
      })

      try {
        if (!item || !modelName) {
          logPublishDebug('skip', { reason: 'missing_item_or_model' })
          return
        }

        if (!effectiveSeedLocalId) {
          logPublishDebug('skip', { reason: 'missing_seed_local_id' })
          return
        }

        if (isPublishActive) {
          logPublishDebug('skip', { reason: 'publish_in_progress' })
          setPublishError('in_progress')
          return
        }

        if (publishMode === 'patch' && patchBlockedByNoPending) {
          logPublishDebug('skip', { reason: 'nothing_to_publish', patchGuard })
          setPublishError('nothing_to_publish')
          return
        }

        const result = await runPublish({
          item,
          publishMode,
          upload,
          activeAccount,
          getAddressForPublish,
          patchGuard,
          beforePublish,
          publishFirst,
        })

        if (result.outcome === 'failed') {
          setPublishErrorDetail(result.detail)
          return
        }
        if (result.outcome === 'publishedFirstOnly') {
          logPublishDebug('outcome', { publishError: null, publishedFirstOnly: publishFirst?.length ?? 0 })
          onPublishStarted?.()
          return
        }
        if (result.outcome === 'started') {
          perfOutcome = 'started'
          logPublishDebug('outcome', { publishError: null, publishStarted: true })
          keepStartingUntilMachineActive = true
          onPublishStarted?.()
          return
        }

        perfOutcome = result.refusal
        setPublishError(result.refusal)
        if (result.detail) setPublishErrorDetail(result.detail)
      } catch (e) {
        perfOutcome = 'exception'
        logPublishDebug('exception', { error: formatPublishErrorForLog(e) }, 'error')
        setPublishErrorDetail(formatPublishFailureMessage(e))
      } finally {
        endHandle({ detail: { outcome: perfOutcome } })
        if (!keepStartingUntilMachineActive) {
          setIsPublishStarting(false)
        }
      }
    },
    [
      item,
      modelName,
      seedLocalId,
      activeAccount,
      getAddressForPublish,
      isPublishActive,
      onPublishStarted,
      patchGuard,
      patchBlockedByNoPending,
      beforePublish,
      publishFirst,
    ],
  )

  const clearPublishError = useCallback(() => {
    setPublishError(null)
    setPublishErrorDetail(null)
  }, [])

  return {
    handlePublish,
    isPublishStarting,
    publishError,
    publishErrorDetail,
    clearPublishError,
  }
}
