import { normalizeSeedUid } from './accent'

export const TRUNC_LEN = 8

export type SlugTrunc = {
  slug: string
  trunc: string
}

/** First 8 hex of the seed uid after stripping 0x — decision 0083. */
export function uidTrunc(seedUid: string): string {
  return normalizeSeedUid(seedUid).slice(0, TRUNC_LEN)
}

export function slugify(raw: string): string {
  const s = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    // Drop intra-word marks so they don't become hyphen boundaries
    // ("humanity's" → humanitys, "u.s.a." → usa, not humanity-s / u-s-a).
    .replace(/['\u2019\u2018\u02bc\u02bb\u2032`]/g, '')
    .replace(/(?<=[a-z0-9])\.(?=[a-z0-9])/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return s || 'item'
}

/**
 * A slug as it is typed into the address field (0075): lowercase letters, digits and single
 * hyphens. Unlike `slugify` it keeps a leading or trailing hyphen, so typing `my-` doesn't lose it;
 * paths still go through `slugify`.
 */
export function typedSlug(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 64)
}

export function formatSlugTrunc(slug: string, seedUid: string): string {
  return `${slugify(slug)}-${uidTrunc(seedUid)}`
}

/**
 * Parse `{slug}-{trunc}` from a path segment.
 * Trunc is the last hyphen-separated token of exactly 8 hex chars.
 */
export function parseSlugTrunc(segment: string): SlugTrunc | null {
  const trimmed = segment.trim().toLowerCase()
  if (!trimmed) return null
  const lastHyphen = trimmed.lastIndexOf('-')
  if (lastHyphen <= 0) return null
  const trunc = trimmed.slice(lastHyphen + 1)
  const slug = trimmed.slice(0, lastHyphen)
  if (!slug || !/^[0-9a-f]{8}$/.test(trunc)) return null
  return { slug, trunc }
}
