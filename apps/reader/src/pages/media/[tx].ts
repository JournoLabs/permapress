import type { APIRoute } from 'astro'
import { isArweaveTxId } from '@permapress/imprint'
import {
  mediaRedirectCacheHeaders,
  mediaUnavailableCacheHeaders,
  negativeCacheHeaders,
} from '../../lib/cacheHeaders'
import { mediaReadBaseUrls, resolveMedia } from '../../lib/mediaGateways'

export const prerender = false

/**
 * Reader-facing media (0239). Redirects to the first gateway that has the transaction, our
 * gateway first; `?attempt=n` skips the first n that do. Never serves the bytes itself.
 */
export const GET: APIRoute = async ({ params, url }) => {
  const tx = params.tx ?? ''
  const attempt = Number(url.searchParams.get('attempt') ?? 0)
  if (
    !isArweaveTxId(tx) ||
    !Number.isInteger(attempt) ||
    attempt < 0 ||
    attempt >= mediaReadBaseUrls().length
  ) {
    return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  }

  const resolved = await resolveMedia(tx, attempt)
  if (resolved.status === 'found') {
    return new Response(null, {
      status: 302,
      headers: { ...mediaRedirectCacheHeaders(), Location: resolved.url },
    })
  }
  return resolved.status === 'missing'
    ? new Response(null, { status: 404, headers: negativeCacheHeaders() })
    : new Response(null, { status: 504, headers: mediaUnavailableCacheHeaders() })
}
