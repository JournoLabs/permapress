const PATH_OVERRIDE_HEADER = 'x-astro-path'

/**
 * Refuses a request that carries `x-astro-path`. `@astrojs/vercel` renders the path that header
 * names in place of the URL's, and the CDN keeps an answer under its URL alone, so one page could
 * be cached at another's address. Nothing here sends the header. Null lets the request through.
 *
 * The adapter's `x_astro_path` query parameter needs no check: it is part of the cache key.
 */
export function refusePathOverride(headers: Headers): Response | null {
  if (!headers.has(PATH_OVERRIDE_HEADER)) return null
  return new Response(null, { status: 400, headers: { 'Cache-Control': 'no-store' } })
}
