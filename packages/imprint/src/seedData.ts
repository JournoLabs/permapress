import { extractBody } from './archive'
import { sealTimeMs } from './format'

/** Read string fields from SeedRecord.data, preferring camelCase over snake_case. */
export function stringField(data: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = data[key]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

export function relationUid(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    const uid = o.seedUid ?? o.SeedUid
    if (typeof uid === 'string' && uid.trim()) return uid.trim()
  }
  return null
}

/** The parts of a seed record that decide membership. */
export type AttestedSeed = {
  seedUid: string
  attester?: string
  data: Record<string, unknown>
}

/**
 * How a post’s publication relation relates to a candidate publication (0101, 0132).
 *
 * A pointer is a claim anyone can seal. Until Inclusion exists, a post is in a title only
 * when the same wallet attested both seeds and the post’s relation names the title
 * (0132). A pointer from anyone else, or one we cannot check because an attester is
 * missing, is `claim`: the title never said so.
 */
export type PublicationRelationKind = 'match' | 'empty' | 'other' | 'claim'

export function sameAttester(a: string | undefined, b: string | undefined): boolean {
  if (!a?.trim() || !b?.trim()) return false
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function publicationRelationKind(
  post: AttestedSeed,
  publication: AttestedSeed,
): PublicationRelationKind {
  const pubUid = relationUid(post.data.publication)
  if (!pubUid) return 'empty'
  if (pubUid.toLowerCase() !== publication.seedUid.toLowerCase()) return 'other'
  return sameAttester(post.attester, publication.attester) ? 'match' : 'claim'
}

/** The title a post is in, or null when it lives at `/posts/…` (0132). `pubs` is keyed by lowercase uid. */
export function homePublication<T extends AttestedSeed>(
  post: AttestedSeed,
  pubs: ReadonlyMap<string, T>,
): T | null {
  const pubUid = relationUid(post.data.publication)
  if (!pubUid) return null
  const publication = pubs.get(pubUid.toLowerCase())
  if (!publication) return null
  return publicationRelationKind(post, publication) === 'match' ? publication : null
}

/**
 * The title keeping a stand-in (0246), or null. `keptFor` is a pointer anyone can seal, so it holds
 * under 0132's rule: the same attester on both seeds. Otherwise the identity is an ordinary one.
 */
export function standInKeeper<T extends AttestedSeed>(
  identity: AttestedSeed,
  pubs: ReadonlyMap<string, T>,
): T | null {
  const pubUid = relationUid(identity.data.keptFor)
  if (!pubUid) return null
  const publication = pubs.get(pubUid.toLowerCase())
  if (!publication) return null
  return sameAttester(identity.attester, publication.attester) ? publication : null
}

export function relationUids(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.startsWith('[')) {
      try {
        return relationUids(JSON.parse(trimmed))
      } catch {
        return []
      }
    }
  }
  if (Array.isArray(value)) {
    return value.map(relationUid).filter((u): u is string => Boolean(u))
  }
  const one = relationUid(value)
  return one ? [one] : []
}

/** First-seen order, case-insensitive. */
export function uniqueUids(uids: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const uid of uids) {
    const key = uid.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(uid)
  }
  return out
}

/** What a record with no name or title is called, in the app and on public pages alike (0315). */
export const UNNAMED = {
  Post: 'Untitled post',
  Publication: 'Untitled publication',
  Portfolio: 'Untitled portfolio',
  Identity: 'Unnamed identity',
} as const

export function publicationName(data: Record<string, unknown>): string {
  return stringField(data, 'name') || UNNAMED.Publication
}

export function portfolioName(data: Record<string, unknown>): string {
  return stringField(data, 'name') || UNNAMED.Portfolio
}

export function postTitle(data: Record<string, unknown>): string {
  return stringField(data, 'title') || UNNAMED.Post
}

/** Where an identity's name is read from, in order: `identityName`, its slug and the title test. */
export const IDENTITY_NAME_FIELDS = ['displayName', 'display_name', 'name'] as const

export function identityName(data: Record<string, unknown>): string {
  return stringField(data, ...IDENTITY_NAME_FIELDS) || UNNAMED.Identity
}

export function identityBio(data: Record<string, unknown>): string {
  return stringField(data, 'profile', 'bio')
}

export function postSummary(data: Record<string, unknown>): string {
  return stringField(data, 'summary', 'description')
}

/**
 * Where a post's stored archive document is (0174). Older posts on OP Sepolia attest their body as
 * `content` or, misspelled, `conent`; none attests `body`.
 */
const POST_HTML_FIELDS = ['html', 'content', 'conent'] as const

/** The archive field as stored: its text, or the storage reference query may give it. */
export function postHtmlField(data: Record<string, unknown>): unknown {
  return POST_HTML_FIELDS.map((key) => data[key]).find((v) => v != null)
}

/** The stored archive document's text. For the article itself, use `postBodyHtml`. */
export function postHtml(data: Record<string, unknown>): string {
  return stringField(data, ...POST_HTML_FIELDS)
}

/** The post's body: the archive's `e-content`, or the whole fragment from before 0174. */
export function postBodyHtml(data: Record<string, unknown>): string {
  const html = postHtml(data)
  return html ? extractBody(html).html : ''
}

/** schema.org datePublished + common CMS / RSS aliases (0108). First match wins. */
export const DATE_PUBLISHED_FIELD_ALIASES = [
  'datePublished',
  'publishedAt',
  'publishDate',
  'publishedOn',
  'pubDate',
  'published_at',
  'date_published',
] as const

export function postDatePublishedRaw(data: Record<string, unknown>): string {
  return stringField(data, ...DATE_PUBLISHED_FIELD_ALIASES)
}

/**
 * Author publish time in ms, or attestation `timeCreated` when unset/invalid.
 * Accepts ISO 8601 and Date.parse-able strings (e.g. RSS RFC 2822).
 */
export function postPublishedTimeMs(
  data: Record<string, unknown>,
  timeCreated: number,
): number {
  const raw = postDatePublishedRaw(data)
  if (raw) {
    const parsed = Date.parse(raw)
    if (!Number.isNaN(parsed)) return parsed
  }
  return sealTimeMs(timeCreated)
}

export function hasNonEmptyTitle(schema: string, data: Record<string, unknown>): boolean {
  if (schema === 'post') return Boolean(stringField(data, 'title'))
  if (schema === 'publication') return Boolean(stringField(data, 'name'))
  if (schema === 'identity') {
    return Boolean(stringField(data, ...IDENTITY_NAME_FIELDS))
  }
  return true
}
