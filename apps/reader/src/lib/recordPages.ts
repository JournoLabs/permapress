import {
  portfolioName,
  earlierVersionsShown,
  homeAddressOf,
  homePublication,
  identityPath,
  portfolioDates,
  portfolioPath,
  postArticleFields,
  postCanonicalUrl,
  postPath,
  publicationHostAddress,
  publicationPath,
  stringField,
} from '@permapress/imprint'
import type { SeedRecord } from './query'
import { siteConfig } from './siteConfig'
import { siteScope } from './siteScope'
import {
  portfolioListing,
  postsForIdentity,
  postsForPublication,
  publicationPeople,
  publicationsByUid,
  publicationsFromPosts,
} from './listings'
import { indexCacheHeaders, postCacheHeaders } from './cacheHeaders'
import { readPortfolioHistory, readPostHistory, readPostVersion } from './postHistory'
import { identityKeeper, postAuthors, postBodyUnread } from './resolve'
import {
  socialMetaForIdentity,
  socialMetaForPortfolio,
  socialMetaForPost,
  socialMetaForPublication,
} from './socialMeta'

/**
 * What a record's page needs, read once its seed is resolved. A publication's, identity's or
 * portfolio's own route and `/@{handle}` (0281) call the same loader, and so do a post's route
 * under a title and its route on the host (0135), so the two render alike.
 * `canonicalPath` is always the record's slug-trunc path, never the handle.
 */

type Time = <T>(name: string, work: Promise<T>) => Promise<T>
const untimed: Time = (_name, work) => work

/** A page's bylines or people, each with whether the site has a page to link it to (0357). */
function withLinks<T extends Parameters<typeof siteScope.showsNamed>[0]>(people: T[]) {
  return people.map((person) => ({ ...person, linked: siteScope.showsNamed(person) }))
}

/** What both post routes decide by: the title in the path, or null at `/posts/…` (0132, 0135). */
type PostTitle = SeedRecord | null

/**
 * A page's address on its title's own site, which search engines are told has the original (0361).
 * Undefined without one, and on a `titles` site, which is its owner's own site for what it lists.
 */
function ownSiteUrl(publication: PostTitle, path: string): string | undefined {
  if (siteConfig().scope === 'titles') return undefined
  const home = homeAddressOf(publication?.data)
  return home ? `${home}${path}` : undefined
}

export async function loadPublicationPage(
  publication: SeedRecord,
  { host, time = untimed }: { host: string; time?: Time },
) {
  const posts = await time('posts', postsForPublication(publication))
  const { people, claimsUnread } = await time('people', publicationPeople(publication, posts))
  const canonicalPath = publicationPath(publication)
  return {
    canonicalPath,
    canonicalUrl: ownSiteUrl(publication, canonicalPath),
    social: socialMetaForPublication(publication),
    publication,
    address: publicationHostAddress(publication, host),
    people: withLinks(people),
    cards: posts.map((post) => ({ post, href: postPath(post, publication) })),
    cache: indexCacheHeaders({ claimsUnread }),
  }
}

/** `claimsUnread` is the resolver's: EAS didn't say whether this identity is itself claimed. */
export async function loadIdentityPage(identity: SeedRecord, { claimsUnread = false }: { claimsUnread?: boolean } = {}) {
  const [{ posts, claimsUnread: claimedUnread }, pubs, keptBy] = await Promise.all([
    postsForIdentity(identity.seedUid),
    publicationsByUid(),
    identityKeeper(identity),
  ])
  return {
    canonicalPath: identityPath(identity),
    social: socialMetaForIdentity(identity, keptBy),
    identity,
    keptBy,
    publications: publicationsFromPosts(posts, pubs),
    cards: posts.map((post) => {
      const publication = homePublication(post, pubs)
      return { post, publication, href: postPath(post, publication) }
    }),
    cache: indexCacheHeaders({ claimsUnread: claimsUnread || claimedUnread }),
  }
}

export async function loadPortfolioPage(portfolio: SeedRecord) {
  const name = portfolioName(portfolio.data)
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

/**
 * The page search should index, for a post's page and its version pages alike (0334, 0343): the
 * post's page here, unless the title names its original page, or its own site (0361). Always read
 * from the post as it is now, never from the version shown.
 */
function postCanonical(post: SeedRecord, publication: PostTitle) {
  const canonicalPath = postPath(post, publication)
  return {
    canonicalPath,
    canonicalUrl:
      postCanonicalUrl({ post: post.data, publication: publication?.data }) ?? ownSiteUrl(publication, canonicalPath),
  }
}

export async function loadPostPage(post: SeedRecord, publication: PostTitle, { time = untimed }: { time?: Time } = {}) {
  const [{ authors, claimsUnread }, { history, failed: historyFailed }] = await Promise.all([
    time('authors', postAuthors(post)),
    time('history', readPostHistory(post)),
  ])
  return {
    ...postCanonical(post, publication),
    social: socialMetaForPost(post, publication),
    publication,
    post,
    article: postArticleFields(post),
    authors: withLinks(authors),
    history,
    earlierVersionsShown: earlierVersionsShown(post.data, publication?.data),
    cache: postCacheHeaders({ bodyUnread: postBodyUnread(post), historyFailed, claimsUnread }),
  }
}

/**
 * A `/v/{version}` page (0253). `not_found` when the post hides its earlier versions or has no such
 * Publish. `unavailable` when EAS didn't answer, so whether the version exists is unknown: not a
 * 404 to keep for minutes.
 */
export async function loadPostVersionPage(
  post: SeedRecord,
  publication: PostTitle,
  { version, changes }: { version: string; changes: boolean },
) {
  if (!earlierVersionsShown(post.data, publication?.data)) return 'not_found'
  const { history, failed } = await readPostHistory(post)
  if (failed) return 'unavailable'
  const view = await readPostVersion(post, history, version, changes)
  if (!view) return 'not_found'
  const { authors, claimsUnread } = await postAuthors(post)
  return {
    ...postCanonical(post, publication),
    social: socialMetaForPost(post, publication),
    publication,
    post,
    authors: withLinks(authors),
    history,
    view,
    cache: postCacheHeaders({ bodyUnread: false, historyFailed: false, claimsUnread }),
  }
}

export type PostPageData = Awaited<ReturnType<typeof loadPostPage>>
export type PostVersionPageData = Exclude<Awaited<ReturnType<typeof loadPostVersionPage>>, string>
export type PublicationPageData = Awaited<ReturnType<typeof loadPublicationPage>>
export type IdentityPageData = Awaited<ReturnType<typeof loadIdentityPage>>
export type PortfolioPageData = Awaited<ReturnType<typeof loadPortfolioPage>>
