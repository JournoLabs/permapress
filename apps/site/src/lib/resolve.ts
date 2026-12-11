import { isArweaveTransactionGatewayUrl } from '@seedprotocol/query'
import { siteGetSeed, siteGetSeeds, siteQueryBySchema, type SeedRecord } from './query'
import {
  homePublication,
  identityPath,
  isSeedUid,
  parseSlugTrunc,
  portfolioPath,
  postHtmlField,
  postPath,
  publicationPath,
  publicationRelationKind,
  relationUid,
  relationUids,
} from '@permapress/imprint'

export type ResolveOk = {
  status: 'ok'
  seed: SeedRecord
}

export type ResolveRedirect = {
  status: 'redirect'
  location: string
  /** The seed the location names, when the redirect is to its own canonical path. */
  seed?: SeedRecord
}

export type ResolveMiss = {
  status: 'not_found'
}

export type ResolveResult = ResolveOk | ResolveRedirect | ResolveMiss

const LIST_CAP = 500

const NOT_FOUND: ResolveMiss = { status: 'not_found' }

type Schema = 'post' | 'publication' | 'identity' | 'portfolio'

/** Each schema's canonical path. A post's is its `/posts/…` path; its last segment is the same under a title. */
const CANONICAL: Record<Schema, (seed: SeedRecord) => string> = {
  post: (seed) => postPath(seed),
  publication: publicationPath,
  identity: identityPath,
  portfolio: portfolioPath,
}

const lastSegment = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

/**
 * True when no gateway served the post's body, so Query left its transaction URL in place: an
 * upload that hasn't reached them yet, or gateways that are down. Query reads such a body again on
 * its next read, cached or not; the page still gets the short cache meanwhile.
 */
export function postBodyUnread(post: SeedRecord): boolean {
  const html = postHtmlField(post.data)
  return typeof html === 'string' && isArweaveTransactionGatewayUrl(html)
}

/**
 * The live seed a `{slug}-{trunc}` segment names (0083): of the seeds whose uid starts with the
 * trunc, the one whose canonical segment is the request, else the only one. They are read by uid
 * prefix without bodies, and the match again with getSeed, so a revoked seed is a miss (0081).
 */
async function findBySegment(schema: Schema, segment: string): Promise<SeedRecord | null> {
  const parsed = parseSlugTrunc(segment)
  if (!parsed) return null
  const { items } = await siteQueryBySchema(schema, {
    uidPrefix: parsed.trunc,
    limit: LIST_CAP,
    hydrateStorage: false,
  })
  const want = segment.trim().toLowerCase()
  const match =
    items.find((item) => lastSegment(CANONICAL[schema](item)) === want) ??
    (items.length === 1 ? items[0] : null)
  if (!match) return null
  return siteGetSeed(match.seedUid)
}

/** The seed when the request is its canonical segment, else a 301 to its canonical path. */
function canonicalOr(seed: SeedRecord, segment: string, path: string): ResolveResult {
  return lastSegment(path) === segment.trim().toLowerCase()
    ? { status: 'ok', seed }
    : { status: 'redirect', location: path, seed }
}

/** Resolve a `{slug}-{trunc}` segment for a schema; a slug that isn't the seed's own redirects. */
export async function resolveSlugTrunc(schema: Schema, segment: string): Promise<ResolveResult> {
  const seed = await findBySegment(schema, segment)
  return seed ? canonicalOr(seed, segment, CANONICAL[schema](seed)) : NOT_FOUND
}

/** Identity: prefer slug-trunc; full uid remains a forever alias (0084). */
export async function resolveIdentitySegment(segment: string): Promise<ResolveResult> {
  if (isSeedUid(segment)) {
    const fresh = await siteGetSeed(segment.trim())
    if (!fresh || fresh.schemaName !== 'identity') return NOT_FOUND
    return { status: 'ok', seed: fresh }
  }
  return resolveSlugTrunc('identity', segment)
}

export async function resolvePublicationSegment(segment: string): Promise<ResolveResult> {
  return resolveSlugTrunc('publication', segment)
}

/**
 * The title a post is in (0132): the seed its `publication` points at, when that is a publication
 * the same wallet attested. Null for a host post.
 */
async function homeOf(post: SeedRecord): Promise<SeedRecord | null> {
  const pubUid = relationUid(post.data.publication)
  const pointed = pubUid ? await siteGetSeed(pubUid) : null
  if (pointed?.schemaName !== 'publication') return null
  return homePublication(post, new Map([[pointed.seedUid.toLowerCase(), pointed]]))
}

/**
 * Resolve a post under a publication path (0101, 0132).
 * Empty relation → 301 to `/posts/…`; other publication → 404; match → ok / slug redirect.
 * A pointer the title never agreed to (`claim`) → 404: the title never included it.
 * A title that held the post and no longer does is a 404 too, for now (0238).
 */
export async function resolvePostUnderPublication(
  publication: SeedRecord,
  postSegment: string,
): Promise<ResolveResult> {
  const post = await findBySegment('post', postSegment)
  if (!post) return NOT_FOUND
  const kind = publicationRelationKind(post, publication)
  if (kind === 'empty') return { status: 'redirect', location: postPath(post) }
  if (kind !== 'match') return NOT_FOUND
  return canonicalOr(post, postSegment, postPath(post, publication))
}

/**
 * Resolve a post under `/posts/{slug}-{trunc}` (0101, 0132).
 * If the post is in a publication, 301 to the publication path. A pointer the title never
 * agreed to, or one at a missing, revoked or non-publication seed, is served here, as a host post.
 */
export async function resolveHostPost(postSegment: string): Promise<ResolveResult> {
  const post = await findBySegment('post', postSegment)
  if (!post || post.schemaName !== 'post') return NOT_FOUND
  const home = await homeOf(post)
  if (home) return { status: 'redirect', location: postPath(post, home) }
  return canonicalOr(post, postSegment, postPath(post))
}

/** A post's authors, in order, read in one `getSeeds`. */
export async function postAuthors(post: SeedRecord): Promise<SeedRecord[]> {
  const authorUids = relationUids(post.data.authors)
  if (!authorUids.length) return []
  const read = new Map(
    [...(await siteGetSeeds(authorUids)).values()].map((seed) => [seed.seedUid.toLowerCase(), seed]),
  )
  return authorUids.flatMap((uid) => read.get(uid.toLowerCase()) ?? [])
}
