import { NETWORK_PATH } from '@permapress/imprint'
import type { SiteBrand } from '@permapress/reader-ui'
import { brandingPath, type BrandingFile } from './branding'
import { PERMAPRESS_SITE, readSiteSettings, type SiteSettings } from '../../site-settings.mjs'

type Env = Record<string, string | undefined>

/**
 * Where the settings come from. A runtime that sets `SITE_SCOPE` or `SITE_PERMAPRESS` is read
 * whole. Else the build's record, which is all a Vercel function has. Else, outside production
 * (`astro dev` and the tests), permapress.xyz. Else the runtime, which stops and says what to set.
 */
export function resolveSiteSettings({
  runtime,
  built,
  production,
}: {
  runtime: Env
  built: Env | null
  production: boolean
}): SiteSettings {
  // Compose passes an unset variable as an empty string.
  if (runtime.SITE_SCOPE?.trim() || runtime.SITE_PERMAPRESS?.trim()) return readSiteSettings(runtime)
  if (built) return readSiteSettings(built)
  return production ? readSiteSettings(runtime) : PERMAPRESS_SITE
}

/** What the header and footer print for these settings. Null is PermaPress's own. */
export function siteBrandFor(site: SiteSettings, logo: BrandingFile | null = null): SiteBrand | null {
  if (site.permapress) return null
  return {
    name: site.name,
    homeHref: site.scope === 'titles' ? '/' : NETWORK_PATH,
    logoUrl: logo && brandingPath('logo', logo),
    directories: site.scope === 'network',
    credit: site.credit,
  }
}

let config: SiteSettings | undefined

/** This site's settings, read once per process. */
export function siteConfig(): SiteSettings {
  config ??= resolveSiteSettings({
    runtime: process.env,
    // Cast for the root test config, which does not load `env.d.ts`.
    built: (import.meta.env.SITE_BUILD_ENV as unknown as Env | undefined) ?? null,
    production: import.meta.env.PROD,
  })
  return config
}
