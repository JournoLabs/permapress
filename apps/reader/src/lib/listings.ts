import { createListings } from '@permapress/imprint'
import { siteClaimsByIdentity, siteGetClaims, siteGetSeeds, siteQueryBySchema } from './query'
import { siteConfig } from './siteConfig'
import { siteScope } from './siteScope'

/**
 * The host's lists, read through the server query (0082), of what the site shows (0357). The same
 * lists back Preview (0189), which has no scope.
 */
export const {
  allPosts,
  allPublications,
  allIdentities,
  publicationsByUid,
  postDirectory,
  postsForPublication,
  postsForIdentity,
  publicationPeople,
  portfolioListing,
  publicationDirectory,
  identityDirectory,
} = createListings(
  {
    queryBySchema: siteQueryBySchema,
    getSeeds: siteGetSeeds,
    getClaims: siteGetClaims,
    claimsByIdentity: siteClaimsByIdentity,
  },
  {
    titles: siteConfig().scope === 'titles' ? siteScope.titles : undefined,
    keep: siteScope.keep,
    hides: siteScope.hides,
    origin: siteConfig().origin,
  },
)

export { publicationsFromPosts } from '@permapress/imprint'
export type { DirectoryRow, PortfolioListing, PostDirectoryCard } from '@permapress/imprint'
