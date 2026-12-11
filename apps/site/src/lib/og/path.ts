import { identityPath, portfolioPath, publicationPath, type SeedRef } from '@permapress/imprint'

/** The heads that have a share card (0206, 0307). Post pages keep their own image. */
export type ShareImageKind = 'publications' | 'identities' | 'portfolios'

export const THEME_VERSION: string = import.meta.env.THEME_VERSION

/**
 * `/og/{theme version}/{publications|identities|portfolios}/{slug}-{trunc}/{head version uid}.png`: everything
 * that decides the card's bytes, so a Publish or a typesetting deploy changes the URL (0206).
 */
export function shareImagePath(
  kind: ShareImageKind,
  seed: SeedRef & { versionUid: string },
): string {
  const page =
    kind === 'publications'
      ? publicationPath(seed)
      : kind === 'identities'
        ? identityPath(seed)
        : portfolioPath(seed)
  const segment = page.slice(page.lastIndexOf('/') + 1)
  return `/og/${THEME_VERSION}/${kind}/${segment}/${seed.versionUid}.png`
}
