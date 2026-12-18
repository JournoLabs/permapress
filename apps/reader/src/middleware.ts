import { defineMiddleware } from 'astro:middleware'
import { profileRequest, profileRequested } from './lib/cpuProfile'
import { timeRequest } from './lib/serverTiming'

/** Times every server-rendered request (see `timeRequest`), and profiles one on request (`cpuProfile`). */
export const onRequest = defineMiddleware((context, next) => {
  if (context.isPrerendered) return next()
  const path = context.url.pathname
  const timed = () =>
    timeRequest(path, (requestStart) => {
      context.locals.requestStart = requestStart
      return next()
    })
  return profileRequested(context.url) ? profileRequest(path, timed) : timed()
})
