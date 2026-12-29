/**
 * What the Node build's server reports about the settings as it starts, from reads the settings
 * alone can't make.
 */
import type { SiteSettings } from '../../site-settings.mjs'
import type { siteGetSeeds } from './query'

/** Logs each listed ID that no live title has. It never rejects. */
export async function reportListedTitles(
  site: SiteSettings,
  getSeeds: typeof siteGetSeeds,
  log: (line: string) => void,
): Promise<void> {
  if (site.scope !== 'titles') return
  try {
    const read = await getSeeds(site.titles)
    const found = new Map([...read.values()].map((seed) => [seed.seedUid.toLowerCase(), seed]))
    for (const id of site.titles) {
      const schema = found.get(id)?.schemaName
      if (schema === 'publication') continue
      if (!schema) log(`SITE_TITLES: No live title has this ID: ${id}`)
      else log(`SITE_TITLES: ${id} is ${/^[aeiou]/.test(schema) ? 'an' : 'a'} ${schema}, not a title.`)
    }
  } catch (error) {
    log(`Couldn't check SITE_TITLES: ${(error as Error).message}`)
  }
}
