import {
  earlierVersionsShown,
  homePublication,
  identityPath,
  portfolioDates,
  portfolioPath,
  postPath,
  publicationHostAddress,
  publicationPath,
  stringField,
} from '@permapress/imprint'
import type { SeedRecord } from './query'
import {
  portfolioListing,
  postsForIdentity,
  postsForPublication,
  publicationPeople,
  publicationsByUid,
  publicationsFromPosts,
} from './listings'
import { readPortfolioHistory } from './postHistory'
import { socialMetaForIdentity, socialMetaForPortfolio, socialMetaForPublication } from './socialMeta'

/**
 * What a publication, identity or portfolio page needs, read once its seed is resolved. Each
 * record's own route and `/@{handle}` (0281) call the same loader, so the two render alike.
 * `canonicalPath` is always the record's slug-trunc path, never the handle.
 */

type Time = <T>(name: string, work: Promise<T>) => Promise<T>
const untimed: Time = (_name, work) => work

export async function loadPublicationPage(
  publication: SeedRecord,
  { host, time = untimed }: { host: string; time?: Time },
) {
  const posts = await time('posts', postsForPublication(publication))
  const people = await time('people', publicationPeople(publication, posts))
  return {
    canonicalPath: publicationPath(publication),
    social: socialMetaForPublication(publication),
    publication,
    address: publicationHostAddress(publication, host),
    people,
    cards: posts.map((post) => ({ post, href: postPath(post, publication) })),
  }
}

export async function loadIdentityPage(identity: SeedRecord) {
  const [posts, pubs] = await Promise.all([postsForIdentity(identity.seedUid), publicationsByUid()])
  return {
    canonicalPath: identityPath(identity),
    social: socialMetaForIdentity(identity),
    identity,
    publications: publicationsFromPosts(posts, pubs),
    cards: posts.map((post) => {
      const publication = homePublication(post, pubs)
      return { post, publication, href: postPath(post, publication) }
    }),
  }
}

export async function loadPortfolioPage(portfolio: SeedRecord) {
  const name = stringField(portfolio.data, 'name') || 'Untitled portfolio'
  const listing = await portfolioListing(portfolio)
  // The record panel (0277): the history needs the listing's section uids and clip titles.
  const history = await readPortfolioHistory(portfolio, listing)
  const first = history[history.length - 1]
  return {
    canonicalPath: portfolioPath(portfolio),
    social: socialMetaForPortfolio(portfolio),
    name,
    description: stringField(portfolio.data, 'description'),
    portfolio,
    featured: listing.featured,
    sections: listing.sections,
    history,
    earlierVersionsShown: earlierVersionsShown(portfolio.data),
    record: {
      publishedAt: first?.at ?? portfolio.timeCreated,
      updatedAt: history.length > 1 ? history[0]!.at : null,
      dates: portfolioDates(portfolio.data),
    },
  }
}

export type PublicationPageData = Awaited<ReturnType<typeof loadPublicationPage>>
export type IdentityPageData = Awaited<ReturnType<typeof loadIdentityPage>>
export type PortfolioPageData = Awaited<ReturnType<typeof loadPortfolioPage>>
