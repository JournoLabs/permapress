import { createListings } from '@permapress/imprint'
import { siteClaimsByIdentity, siteGetClaims, siteGetSeeds, siteQueryBySchema } from './query'

/** The host's lists, read through the server query (0082). The same lists back Preview (0189). */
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
} = createListings({
  queryBySchema: siteQueryBySchema,
  getSeeds: siteGetSeeds,
  getClaims: siteGetClaims,
  claimsByIdentity: siteClaimsByIdentity,
})

export { publicationsFromPosts } from '@permapress/imprint'
export type { DirectoryRow, PortfolioListing, PostDirectoryCard } from '@permapress/imprint'
