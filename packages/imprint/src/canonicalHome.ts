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

function httpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  try {
    new URL(trimmed)
    return trimmed
  } catch {
    return null
  }
}

/**
 * The post page's `<link rel=canonical>`: the post's `importUrl` when its title says `source` and
 * that is an http(s) URL, else `hostUrl`. A post with no original keeps its page on this host.
 */
export function postCanonicalUrl({
  post,
  publication,
  hostUrl,
}: {
  post: Record<string, unknown>
  publication?: Record<string, unknown> | null
  hostUrl: string
}): string {
  if (canonicalHomeOf(publication) !== 'source') return hostUrl
  return httpUrl(post.importUrl ?? post.import_url) ?? hostUrl
}
