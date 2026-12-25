/**
 * The attested `canonicalHome` on a Publication (P12, modelled on 0258's `earlierVersions`): which
 * page search engines are told is a post's main copy. `source` is the post's original page
 * (`importUrl`); `publication` is its page on this host. Absent or unknown is `publication`, which
 * is what every page said before the property existed.
 */
export type CanonicalHome = 'source' | 'publication'

export function canonicalHomeOf(publication?: Record<string, unknown> | null): CanonicalHome {
  const value = publication?.canonicalHome ?? publication?.canonical_home
  return value === 'source' ? 'source' : 'publication'
}

/**
 * A post's original address, normalised as a browser would (`https://Example.com` is
 * `https://example.com/`), or null when `importUrl` isn't an http(s) address. The canonical link,
 * the History panel and the manage page all use it, so they name the same address.
 */
export function postOriginalUrl(post: Record<string, unknown>): string | null {
  const value = post.importUrl ?? post.import_url
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/**
 * The page outside this host that a post's `<link rel=canonical>` names: its original address when
 * its title says `source`. Null when the post's page here is the canonical one, which includes a
 * post with no original.
 */
export function postCanonicalUrl({
  post,
  publication,
}: {
  post: Record<string, unknown>
  publication?: Record<string, unknown> | null
}): string | null {
  return canonicalHomeOf(publication) === 'source' ? postOriginalUrl(post) : null
}
