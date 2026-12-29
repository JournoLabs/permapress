import { defineMiddleware } from 'astro:middleware'
import { profileRequest, profileRequested } from './lib/cpuProfile'
import { refusePathOverride } from './lib/pathOverride'
import { timeRequest } from './lib/serverTiming'

/**
 * Refuses a request that overrides its path (`pathOverride`), times every other server-rendered
 * one (see `timeRequest`), and profiles one on request (`cpuProfile`).
 */
export const onRequest = defineMiddleware((context, next) => {
  if (context.isPrerendered) return next()
  const refused = refusePathOverride(context.request.headers)
  if (refused) return refused
  const path = context.url.pathname
  const timed = () =>
    timeRequest(path, (requestStart) => {
      context.locals.requestStart = requestStart
      return next()
    })
  return profileRequested(context.url) ? profileRequest(path, timed) : timed()
})
