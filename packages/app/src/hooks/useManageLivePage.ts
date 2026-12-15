import { useMemo } from 'react'
import { useItemProperty } from '@seedprotocol/react'
import type { GetPublishPendingDiffResult, SeedPublishState } from '@seedprotocol/sdk'
import { identityPath, portfolioPath, publicationPath, type SeedRef } from '@permapress/imprint'
import { hasLivePage, livePageAt, publishedValue, type LivePage } from '~/helpers/livePage'

export type ManageModel = 'Publication' | 'Portfolio' | 'Identity'

const PATH: Record<ManageModel, (seed: SeedRef) => string> = {
  Publication: publicationPath,
  Portfolio: portfolioPath,
  Identity: identityPath,
}

/** The property the path's slug falls back to when `slug` is empty. */
export const NAME_PROPERTY: Record<ManageModel, string> = {
  Publication: 'name',
  Portfolio: 'name',
  Identity: 'displayName',
}

type Args = {
  modelName: ManageModel
  seedLocalId: string | undefined
  seedUid: string | undefined
  pendingDiff: GetPublishPendingDiffResult
  seedPublishState: SeedPublishState
}

/**
 * The page a stranger reads for a publication, portfolio or identity (0182, 0188). Built from the
 * last published version, so an unpublished rename never moves the link. Null when there is no
 * page: never published, or unpublished (a host 404, 0081).
 */
export function useManageLivePage({
  modelName,
  seedLocalId,
  seedUid,
  pendingDiff,
  seedPublishState,
}: Args): LivePage | null {
  const ids = { seedLocalId, seedUid }
  const nameProperty = NAME_PROPERTY[modelName]
  const { property: slugProperty } = useItemProperty({ propertyName: 'slug', ...ids })
  const { property: nameValue } = useItemProperty({ propertyName: nameProperty, ...ids })

  const slug = publishedValue(pendingDiff, 'slug', slugProperty)
  const name = publishedValue(pendingDiff, nameProperty, nameValue)
  const live = hasLivePage(seedUid, seedPublishState)

  return useMemo(() => {
    if (!live || !seedUid) return null
    return livePageAt(PATH[modelName]({ seedUid, data: { slug: slug ?? '', [nameProperty]: name ?? '' } }))
  }, [live, seedUid, modelName, nameProperty, slug, name])
}
