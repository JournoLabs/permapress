/** What a site's own `/` is (0357). */
import { publicationPath } from '@permapress/imprint'
import type { SiteSettings } from '../../site-settings.mjs'
import type { SeedRecord } from './query'
import type { SiteScope } from './siteScope'

export type SiteHome =
  | { kind: 'network' }
  | { kind: 'redirect'; location: string }
  | { kind: 'list'; titles: SeedRecord[] }
  | { kind: 'none' }

/** Rejects when the titles can't be read: the answer is cached, so it is never a guess. */
export async function siteHome(site: SiteSettings, scope: SiteScope): Promise<SiteHome> {
  if (site.scope === 'network') return { kind: 'network' }
  const titles = await scope.titles()
  if (!titles.length) return { kind: 'none' }
  // By what the settings list, not what is live: one of two unpublished still leaves a list.
  if (site.titles.length === 1) return { kind: 'redirect', location: publicationPath(titles[0]!) }
  return { kind: 'list', titles }
}
