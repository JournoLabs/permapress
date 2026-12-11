import { useMemo } from 'react'
import { useItems } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { useTrashItems, isInTrash, type TrashModel } from '~/helpers/trash'
import { useEasPullOnView, useEasSyncInProgress } from '~/helpers/easSync'
import { useListItemsDisplayReady } from '~/hooks/useListItemsDisplayReady'
import { useListMotion, type ListMotion } from '~/hooks/useListMotion'

const NONE: IItem<any>[] = []

/** A list row's key: the local id, else the uid of a seed this device only knows from EAS. */
export const listRowId = (item: IItem<any>): string => item.seedLocalId || item.seedUid

/**
 * The author's own seeds of one model, minus what is in Trash. `items` stays empty until Trash has
 * answered as well, or trashed rows draw first and then leave.
 */
export function useOwnedItems(
  modelName: TrashModel,
  keep?: (item: IItem<any>) => boolean,
): { items: IItem<any>[]; isLoading: boolean; error: unknown } {
  const { items, isLoading, error } = useItems({ modelName, includeEas: true, addressFilter: 'owned' })
  const trash = useTrashItems()
  const visible = useMemo(
    () =>
      trash
        ? (items ?? []).filter((i: IItem<any>) => !isInTrash(modelName, i, trash) && (!keep || keep(i)))
        : NONE,
    // `keep` is a module-level function at every caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, trash, modelName],
  )
  return { items: visible, isLoading: isLoading || trash === undefined, error }
}

export type OwnedList = ListMotion<IItem<any>> & {
  /** The status line (0164): loading, rows still arriving, or an EAS check in progress. */
  status: string | null
  /** True only once nothing is loading, checking or leaving (0164). */
  isEmpty: boolean
  hasItems: boolean
  error: unknown
}

/**
 * One list page's rows: the author's own seeds, minus Trash, pulled from EAS on view (0049), drawn
 * once their words have arrived, with motion for rows that come and go (0166, 0168).
 */
export function useOwnedList({
  modelName,
  noun,
  keep,
}: {
  modelName: TrashModel
  /** Singular and plural, for the status line. */
  noun: [string, string]
  keep?: (item: IItem<any>) => boolean
}): OwnedList {
  const { items, isLoading, error } = useOwnedItems(modelName, keep)
  useEasPullOnView()
  const syncing = useEasSyncInProgress()
  // Identity rows draw from the avatar and display name, which the display wait doesn't know.
  const waits = modelName !== 'Identity'
  const display = useListItemsDisplayReady(waits ? items : NONE, waits ? modelName : 'Post')
  const readyItems = waits ? display.readyItems : items
  const pendingCount = waits ? display.pendingCount : 0
  const settled = !isLoading && !syncing && pendingCount === 0
  const motion = useListMotion(readyItems, listRowId, settled)

  const hasItems = !error && items.length > 0
  const isEmpty = !isLoading && !syncing && !error && items.length === 0 && motion.leaving.size === 0

  const [one, many] = noun
  let status: string | null = null
  if (isLoading) status = `Loading ${many}…`
  else if (pendingCount > 0) status = pendingCount === 1 ? `Loading 1 ${one}…` : `Loading ${pendingCount} ${many}…`
  else if (syncing) status = hasItems ? `Checking for new ${many}…` : `Checking for ${many}…`

  return { ...motion, status, isEmpty, hasItems, error }
}
