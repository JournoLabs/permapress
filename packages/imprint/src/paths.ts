import { formatSlugTrunc, slugify, uidTrunc } from './slug'
import type { SeedRef } from './types'
import { IDENTITY_NAME_FIELDS, stringField } from './seedData'

/** The production host for published pages and the marketing site, without protocol. */
export const DEFAULT_PUBLIC_HOST = 'permapress.xyz'

/** Host reading gateway — preferred path; `/read` is an alias (0102). */
export const NETWORK_PATH = '/network'

export function publicationPath(seed: SeedRef): string {
  const slug = stringField(seed.data, 'slug') || slugify(stringField(seed.data, 'name') || 'publication')
  return `/${formatSlugTrunc(slug, seed.seedUid)}`
}

/** Host path as drawn on the publication head — study 11 §06, without protocol. */
export function publicationHostAddress(seed: SeedRef, host = DEFAULT_PUBLIC_HOST): string {
  return `${host}${publicationPath(seed)}`
}

/**
 * Public URL for a post (0101).
 * With a publication → `/{pub}/{post}`; without → `/posts/{post}`.
 */
export function postPath(post: SeedRef, publication?: SeedRef | null): string {
  const postSlug =
    stringField(post.data, 'slug') || slugify(stringField(post.data, 'title') || 'post')
  const postSeg = formatSlugTrunc(postSlug, post.seedUid)
  return publication ? `${publicationPath(publication)}/${postSeg}` : `/posts/${postSeg}`
}

/**
 * The live page for a post on a host (0182). Null when the environment has no host: nothing
 * links to a page that isn't there. Callers decide whether there is a page at all (a published,
 * unrevoked version); this only builds the address.
 */
export function publicPostUrl(
  post: SeedRef,
  home: SeedRef | null,
  hostOrigin: string | null,
): string | null {
  if (!hostOrigin) return null
  return `${hostOrigin.replace(/\/$/, '')}${postPath(post, home)}`
}

/** A URL as drawn in running text: no protocol, no trailing slash. */
export function hostAddress(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

/**
 * The slug in an identity's path: its sealed slug, else its name read as `identityName` reads it.
 * The site resolver compares a path's slug with this, so both must read the name the same way.
 */
export function identitySlug(data: Record<string, unknown>): string {
  return slugify(
    stringField(data, 'slug') ||
      stringField(data, ...IDENTITY_NAME_FIELDS) ||
      'identity',
  )
}

export function identityPath(seed: SeedRef): string {
  return `/identities/${formatSlugTrunc(identitySlug(seed.data), seed.seedUid)}`
}

export function portfolioPath(seed: SeedRef): string {
  const slug = stringField(seed.data, 'slug') || slugify(stringField(seed.data, 'name') || 'portfolio')
  return `/portfolios/${formatSlugTrunc(slug, seed.seedUid)}`
}

export { uidTrunc, formatSlugTrunc, slugify }
