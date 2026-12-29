import { defineMiddleware } from 'astro:middleware'
import { redirectCacheHeaders } from '../lib/cacheHeaders'

/**
 * Gives a redirect with no `Cache-Control` the short one. The page cache in front of the Node build
 * can't keep an answer without a header, so the page last kept at a renamed address would go on
 * being served for as long as its own header allows, a day.
 */
export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next()
  if (response.headers.has('Location') && !response.headers.has('Cache-Control')) {
    response.headers.set('Cache-Control', redirectCacheHeaders()['Cache-Control'])
  }
  return response
})
