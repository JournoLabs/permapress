import { createListings } from '@permapress/imprint'
import { siteGetSeeds, siteQueryBySchema } from './query'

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
})

export { publicationsFromPosts } from '@permapress/imprint'
export type { DirectoryRow, PortfolioListing, PostDirectoryCard } from '@permapress/imprint'
