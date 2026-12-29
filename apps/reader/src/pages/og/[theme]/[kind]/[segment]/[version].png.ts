import type { APIRoute } from 'astro'
import {
  identityKeeper,
  resolveIdentitySegment,
  resolvePublicationSegment,
  resolveSlugTrunc,
} from '../../../../../lib/resolve'
import {
  bodyUnreadCacheHeaders,
  liveIndexCacheHeaders,
  missCacheHeaders,
  negativeCacheHeaders,
  personMissCacheHeaders,
  shareImageCacheHeaders,
} from '../../../../../lib/cacheHeaders'
import {
  identityCardHead,
  portfolioCardHead,
  publicationCardHead,
  renderCard,
} from '../../../../../lib/og/card'
import { shareImagePath, type ShareImageKind } from '../../../../../lib/og/path'
import { siteConfig } from '../../../../../lib/siteConfig'

export const prerender = false

/**
 * The share card for a publication, identity or portfolio head (0206, 0307). Resolves the head as the page does:
 * 404 when the seed is revoked or unknown (0081), 302 to the current URL when the head version,
 * the slug or the theme version in the path is not the current one, else the PNG.
 */
export const GET: APIRoute = async ({ params, url }) => {
  const kind = params.kind as ShareImageKind
  const segment = params.segment ?? ''
  if ((kind !== 'publications' && kind !== 'identities' && kind !== 'portfolios') || !segment) {
    return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  }

  const resolved =
    kind === 'publications'
      ? await resolvePublicationSegment(segment)
      : kind === 'identities'
        ? await resolveIdentitySegment(segment)
        : await resolveSlugTrunc('portfolio', segment)
  if (resolved.status === 'not_found') {
    const headers = kind === 'identities' ? personMissCacheHeaders(siteConfig(), resolved) : missCacheHeaders(resolved)
    return new Response(null, { status: 404, headers })
  }
  const seed = resolved.seed
  if (!seed || (kind === 'identities' && seed.schemaName !== 'identity')) {
    return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  }

  const current = shareImagePath(kind, seed)
  if (url.pathname.toLowerCase() !== current.toLowerCase()) {
    return new Response(null, {
      status: 302,
      headers: { ...negativeCacheHeaders(), Location: current },
    })
  }

  const host = siteConfig().address
  const head =
    kind === 'publications'
      ? publicationCardHead(seed, host)
      : kind === 'identities'
        ? identityCardHead(seed, host, await identityKeeper(seed))
        : portfolioCardHead(seed, host)
  // EAS didn't say whether the stand-in is claimed, so its card isn't kept (0348).
  const claimsUnread = 'claimsUnread' in resolved && resolved.claimsUnread
  const { png, complete } = await renderCard(head)
  return new Response(png, {
    status: 200,
    headers: {
      // A card missing an image it names is kept only as long as the page.
      ...(claimsUnread ? bodyUnreadCacheHeaders() : complete ? shareImageCacheHeaders() : liveIndexCacheHeaders()),
      'Content-Type': 'image/png',
      'Content-Length': String(png.byteLength),
    },
  })
}
