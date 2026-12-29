import type { APIRoute } from 'astro'
import { negativeCacheHeaders, shareImageCacheHeaders } from '../../lib/cacheHeaders'
import { cardBrand, renderSiteCard } from '../../lib/og/card'
import { siteConfig } from '../../lib/siteConfig'
import type { SiteSettings } from '../../../site-settings.mjs'

export const prerender = false

/** The default share card of a site under its own name. permapress.xyz's is the static `/og.png`. */
export async function siteCard(site: SiteSettings): Promise<Response> {
  const brand = cardBrand(site)
  if (!brand) return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  const { png } = await renderSiteCard(brand, site.address)
  return new Response(png, {
    headers: {
      ...shareImageCacheHeaders(),
      'Content-Type': 'image/png',
      'Content-Length': String(png.byteLength),
    },
  })
}

export const GET: APIRoute = () => siteCard(siteConfig())
