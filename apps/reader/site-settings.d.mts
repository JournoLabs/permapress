export type SiteSettings = {
  /** The site's host name, lowercase: `words.example.org`. */
  address: string
  /** `https://` and the address. */
  origin: string
  name: string
  scope: 'network' | 'titles'
  /** Lowercase full record IDs, in the order given. Empty with `network`. */
  titles: readonly string[]
  /** Lowercase full record IDs the site does not show. */
  hidden: ReadonlySet<string>
  /** Network scope: lowercase full record IDs of the titles search engines may index, when only those. */
  indexed: ReadonlySet<string>
  /** Network scope: may search engines index every page. */
  index: boolean
  credit: boolean
  /** permapress.xyz itself: handles, its links, wordmark, icons and share card. */
  permapress: boolean
}

export const PERMAPRESS_SITE: SiteSettings

export class SiteSettingsError extends Error {
  constructor(problems: string[])
  /** One sentence each, naming the setting. */
  problems: string[]
}

export function readSiteSettings(env: Record<string, string | undefined>): SiteSettings

export const OWNER_SETTINGS: string[]

export const UNLISTED_SETTINGS: string[]

export function ownServerProblems(env: Record<string, string | undefined>): string[]

export function siteSettingsBuild(env: Record<string, string | undefined>): {
  name: string
  hooks: {
    'astro:config:setup': (options: {
      command: string
      updateConfig: (config: { vite: { define: Record<string, string> } }) => unknown
    }) => void
  }
}
