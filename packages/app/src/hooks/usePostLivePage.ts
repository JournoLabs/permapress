import { useMemo } from 'react'
import { useItem, useItemProperty } from '@seedprotocol/react'
import type { GetPublishPendingDiffResult, SeedPublishState } from '@seedprotocol/sdk'
import { normalizeRelationPropertyValue } from '@seedprotocol/arweave'
import { postPath } from '@permapress/imprint'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'
import { hasLivePage, livePageAt, publishedValue, type LivePage } from '~/helpers/livePage'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'

type Args = {
  seedLocalId: string | undefined
  seedUid: string | undefined
  pendingDiff: GetPublishPendingDiffResult
  seedPublishState: SeedPublishState
}

/**
 * The page a stranger reads for this post, built from the last published version (0182): a
 * pending slug or publication in Details never moves the link, and neither does a pending rename
 * or slug edit on its title. Null when there is no page — never published, or unpublished (revoked
 * seeds are a host 404, 0081).
 */
export function usePostLivePage({
  seedLocalId,
  seedUid,
  pendingDiff,
  seedPublishState,
}: Args): LivePage | null {
  const ids = { seedLocalId, seedUid }
  const { property: slugProperty } = useItemProperty({ propertyName: 'slug', ...ids })
  const { property: titleProperty } = useItemProperty({ propertyName: 'title', ...ids })
  const { property: publicationProperty } = useItemProperty({ propertyName: 'publication', ...ids })

  const slug = publishedValue(pendingDiff, 'slug', slugProperty)
  const title = publishedValue(pendingDiff, 'title', titleProperty)
  const publicationRef =
    normalizeRelationPropertyValue(publishedValue(pendingDiff, 'publication', publicationProperty)) ?? null
  const publicationIsUid = isValidEasAttestationUid(publicationRef)

  // The relation may hold the title's uid or, before it was published, its local id.
  const publicationIds = {
    seedUid: publicationIsUid ? (publicationRef ?? undefined) : undefined,
    seedLocalId: publicationRef && !publicationIsUid ? publicationRef : undefined,
  }
  const { item: publication } = useItem({ modelName: 'Publication', ...publicationIds })
  const publicationSeedUid = (publication as { seedUid?: string } | undefined)?.seedUid
  // The title's slug and name as its last published version holds them, as the host prints them.
  const { pendingDiff: publicationDiff } = usePublishPendingDiff({
    seedLocalId: (publication as { seedLocalId?: string } | undefined)?.seedLocalId,
    seedUid: publicationSeedUid,
  })
  const { property: publicationSlugProperty } = useItemProperty({ propertyName: 'slug', ...publicationIds })
  const { property: publicationNameProperty } = useItemProperty({ propertyName: 'name', ...publicationIds })
  const publicationSlug = publishedValue(publicationDiff, 'slug', publicationSlugProperty)
  const publicationName = publishedValue(publicationDiff, 'name', publicationNameProperty)

  const live = hasLivePage(seedUid, seedPublishState)

  return useMemo(() => {
    if (!live || !seedUid) return null
    const post = { seedUid, data: { slug: slug ?? '', title: title ?? '' } }
    // Details only offers the author's own titles, so a published relation is the home (0135).
    // A title with no uid has no path; the host serves the post at `/posts/…`.
    const home =
      publicationRef && publicationSeedUid && isValidEasAttestationUid(publicationSeedUid)
        ? { seedUid: publicationSeedUid, data: { slug: publicationSlug ?? '', name: publicationName ?? '' } }
        : null
    return livePageAt(postPath(post, home))
  }, [live, seedUid, slug, title, publicationRef, publicationSeedUid, publicationSlug, publicationName])
}
