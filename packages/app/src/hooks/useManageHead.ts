import { useItemProperty } from '@seedprotocol/react'
import { useNavigate } from 'react-router'
import { UNNAMED } from '@permapress/imprint'
import { managePreview } from '~/components/Preview/managePreview'
import { moveToTrash } from '~/helpers/trash'
import { NAME_PROPERTY, useManageLivePage, type ManageModel } from '~/hooks/useManageLivePage'
import type { useManagePublish } from '~/hooks/useManagePublish'

/** Where Move to trash goes once the item is in the trash: the model's list. */
const LIST_PATH: Record<ManageModel, string> = {
  Publication: '/publications',
  Portfolio: '/portfolios',
  Identity: '/identities',
}

/** The preview's title while the name is empty (0315). */
const UNTITLED: Record<ManageModel, string> = {
  Publication: UNNAMED.Publication,
  Portfolio: UNNAMED.Portfolio,
  Identity: UNNAMED.Identity,
}

/**
 * What a publication, portfolio or identity manage page's head shows besides the publish wiring:
 * the seed uid, the live page, the preview, the name and Move to trash. The head is drawn before
 * the item loads (0213), so the uid falls back to the route's.
 *
 * `item.seedUid` reads the item's machine context, and Seed's `useItem` re-renders when that
 * changes, so the uid a first Publish assigns shows without reading the machine here.
 */
export function useManageHead(modelName: ManageModel, publish: ReturnType<typeof useManagePublish>) {
  const navigate = useNavigate()
  const { item, routeLocalId, routeUid, pendingCount } = publish
  const { pendingDiff, seedPublishState } = publish.pendingState
  const seedUid = item?.seedUid || routeUid

  const nameProperty = NAME_PROPERTY[modelName]
  const { property } = useItemProperty({ propertyName: nameProperty, seedLocalId: routeLocalId, seedUid: routeUid })
  const value = property?.value ?? (item as unknown as Record<string, unknown> | undefined)?.[nameProperty]
  const name = value != null && value !== '' ? String(value) : undefined

  const livePage = useManageLivePage({
    modelName,
    seedLocalId: publish.seedLocalId,
    seedUid,
    pendingDiff,
    seedPublishState,
  })
  const preview = managePreview({
    modelName,
    seedLocalId: publish.seedLocalId,
    seedUid,
    title: name?.trim() || UNTITLED[modelName],
    livePage,
    hasEdits: pendingCount > 0,
  })

  const onMoveToTrash = () => {
    if (!item) return
    void moveToTrash(modelName, item).then((moved) => {
      if (moved) navigate(LIST_PATH[modelName])
    })
  }

  return { seedUid, livePage, preview, name, onMoveToTrash }
}
