import { apiFetch } from '~/helpers/permapressApi'
import type { LinkBackState } from '~/helpers/republishApi'

/**
 * `/api/auto-publish/links*`: whether a feed's site links back to the author's PermaPress page
 * (0345). A feed turns on, and publishes each item, only while it does.
 */
export type FeedLink = {
  id: number
  feedUrl: string
  publicationSeedUid: string
  /** The site as the author reads it, e.g. `example.com/blog`. */
  site: string
  siteUrl: string | null
  /** The page an author's own feed sits under. A link there counts too. */
  ownPage: string | null
  /** The feed's items name two or more authors, so a recent post doesn't count. */
  namesMany: boolean
  state: LinkBackState
  /** The last answer about the site was a pass: a check now running, or a site unread for up to 7 days, keeps it. */
  passed: boolean
  checkedAt: string | null
  /** The pages the check read. */
  pages: string[]
  error: string | null
  passedAt: string | null
  foundOn: string | null
  phrase: string | null
  /** Null once the phrase has been found: it no longer expires. */
  phraseExpiresAt: string | null
}

/** A saved feed's link, as its pipeline carries it. */
export type PipelineLink = {
  id: number | null
  site: string
  passed: boolean
  /** From when its items need the link. In the future for a feed that was on before the rule. */
  requiredFrom: string | null
}

const PATH = '/api/auto-publish/links'

/** The feed's link, made the first time it is asked for. The server reads the feed then. */
export function openFeedLink(
  token: string,
  body: { feedUrl: string; publicationSeedUid: string },
): Promise<FeedLink> {
  return apiFetch(PATH, { token, body, what: 'Reading the feed’s link' })
}

export function getFeedLink(token: string, id: number): Promise<FeedLink> {
  return apiFetch(`${PATH}/${id}`, { token, what: 'Reading the feed’s link' })
}

/** Queues a check of the site: the link comes back as `checking`. */
export function checkFeedLink(token: string, id: number): Promise<FeedLink> {
  return apiFetch(`${PATH}/${id}/check`, { token, method: 'POST', what: 'Check' })
}
