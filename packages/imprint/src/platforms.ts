/**
 * Platforms whose mark *Change image* offers first (0318), host → the platform's own black mark, a
 * file in the app's `assets/platform-marks/`. Only platforms whose brand guidelines let a third party
 * show that mark as a link to someone's profile are listed, each with an official black file we hold
 * unchanged. A host matches itself and every subdomain of it, so `uk.linkedin.com` is LinkedIn.
 * Mastodon instances vary: only the flagship instances are listed, and any other is found through
 * *Choose an icon*.
 */
export type Platform = {
  /** The platform's own name, as the strip labels its mark. */
  name: string
  /** The mark's file name in `assets/platform-marks/`. */
  mark: string
  hosts: readonly string[]
}

export const PLATFORMS: readonly Platform[] = [
  { name: 'LinkedIn', mark: 'linkedin.png', hosts: ['linkedin.com', 'lnkd.in'] },
  { name: 'GitHub', mark: 'github.svg', hosts: ['github.com'] },
  { name: 'Bluesky', mark: 'bluesky.svg', hosts: ['bsky.app'] },
  { name: 'Mastodon', mark: 'mastodon.svg', hosts: ['mastodon.social', 'mastodon.online'] },
  { name: 'Dribbble', mark: 'dribbble.svg', hosts: ['dribbble.com'] },
]

/** The listed platform a host belongs to, or null. Case, `www.` and a trailing dot don't matter. */
export function platformForHost(host: string): Platform | null {
  const h = host.trim().toLowerCase().replace(/\.$/, '')
  if (!h) return null
  return PLATFORMS.find((p) => p.hosts.some((listed) => h === listed || h.endsWith(`.${listed}`))) ?? null
}

/** The listed platform a link is on, or null for a link that isn't a URL. */
export function platformForUrl(url: string): Platform | null {
  try {
    return platformForHost(new URL(url).hostname)
  } catch {
    return null
  }
}
