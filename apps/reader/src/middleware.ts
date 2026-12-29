import { configureSiteBrand } from '@permapress/reader-ui'
import { defineMiddleware } from 'astro:middleware'
import { siteBranding } from './lib/branding'
import { negativeCacheHeaders } from './lib/cacheHeaders'
import { profileRequest, profileRequested } from './lib/cpuProfile'
import { refusePathOverride } from './lib/pathOverride'
import { timeRequest } from './lib/serverTiming'
import { siteGetSeeds } from './lib/query'
import { siteBrandFor, siteConfig } from './lib/siteConfig'
import { routeAllowed } from './lib/siteScope'
import { reportListedTitles } from './lib/startCheck'

// Read as this loads, so a bad setting or branding file stops the first request on every route.
configureSiteBrand(siteBrandFor(siteConfig(), siteBranding(siteConfig())?.logo))

// Asked for by the Node build's `server.mjs` as it starts. Not awaited: a listed ID that can't be
// read doesn't stop the site. The first test leaves this out of the Vercel build.
if (import.meta.env.OWN_SERVER_BUILD && process.env.READER_START_CHECK === 'on') {
  void reportListedTitles(siteConfig(), siteGetSeeds, (line) => console.warn(line))
}

/**
 * Refuses a request that overrides its path (`pathOverride`), answers 404 for a route this site
 * doesn't have (0357), else times every server-rendered request (see `timeRequest`), and profiles
 * one on request (`cpuProfile`). A rewrite comes through here again under the route it names, so
 * `/` and `/read` need `/network` to be allowed.
 */
export const onRequest = defineMiddleware((context, next) => {
  // First: the 404 below is cached, and would be kept under the URL rather than the path rendered.
  const refused = context.isPrerendered ? null : refusePathOverride(context.request.headers)
  if (refused) return refused
  if (!routeAllowed(siteConfig(), context.routePattern)) {
    return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  }
  if (context.isPrerendered) return next()
  const path = context.url.pathname
  const timed = () =>
    timeRequest(path, (requestStart) => {
      context.locals.requestStart = requestStart
      return next()
    })
  return profileRequested(context.url) ? profileRequest(path, timed) : timed()
})
