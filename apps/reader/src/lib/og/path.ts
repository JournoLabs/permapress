import { identityPath, portfolioPath, publicationPath, type SeedRef } from '@permapress/imprint'
import { brandVersion, siteBranding, type Branding } from '../branding'
import { siteConfig } from '../siteConfig'
import type { SiteSettings } from '../../../site-settings.mjs'

/** The heads that have a share card (0206, 0307). Post pages keep their own image. */
export type ShareImageKind = 'publications' | 'identities' | 'portfolios'

export const THEME_VERSION: string = import.meta.env.THEME_VERSION

/**
 * `/og/{theme version}/{publications|identities|portfolios}/{slug}-{trunc}/{head version uid}.png`: everything
 * that decides the card's bytes, so a Publish or a typesetting deploy changes the URL (0206). A site
 * under its own name adds `-{brand version}` to the theme version, for its name, address and logo.
 */
export function shareImagePath(
  kind: ShareImageKind,
  seed: SeedRef & { versionUid: string },
  site: SiteSettings = siteConfig(),
  branding: Branding | null = siteBranding(site),
): string {
  const page =
    kind === 'publications'
      ? publicationPath(seed)
      : kind === 'identities'
        ? identityPath(seed)
        : portfolioPath(seed)
  const segment = page.slice(page.lastIndexOf('/') + 1)
  const theme = branding ? `${THEME_VERSION}-${brandVersion(site, branding)}` : THEME_VERSION
  return `/og/${theme}/${kind}/${segment}/${seed.versionUid}.png`
}
