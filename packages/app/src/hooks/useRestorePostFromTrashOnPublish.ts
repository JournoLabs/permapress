import { useEffect, useRef } from 'react'
import { useItemPublishStatus } from '@seedprotocol/publish'
import type { Item } from '@seedprotocol/sdk'
import { removeFromTrash } from '~/helpers/trash'

/** After a successful publish, clear the app-level trash mark for that post (Dexie), if any. */
export function useRestorePostFromTrashFromItem(
  post: Item<any> | null | undefined,
  seedLocalId: string,
): void {
  const { publishValue, latestRecord } = useItemPublishStatus(seedLocalId)
  /** Dedupe: UI can report `success` without `latestRecord.completedAt` (older rows). */
  const lastDedupeKey = useRef<string>('')

  useEffect(() => {
    if (publishValue !== 'success' || !post) return
    const dedupeKey = `${seedLocalId}:${latestRecord?.id ?? 'n'}:${latestRecord?.startedAt ?? 0}`
    if (lastDedupeKey.current === dedupeKey) return
    lastDedupeKey.current = dedupeKey
    void removeFromTrash('Post', post)
  }, [publishValue, post, seedLocalId, latestRecord?.id, latestRecord?.startedAt])
}
