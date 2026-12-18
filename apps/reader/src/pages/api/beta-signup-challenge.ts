import type { APIRoute } from 'astro'
import {
  clientIp,
  hmacSecret,
  isAllowedBrowserOrigin,
  issueFillToken,
} from '../../lib/marketing/betaSignupGuard'
import { CHALLENGE_LIMIT, consumeRateLimit } from '../../lib/marketing/betaSignupRateLimit'

export const prerender = false

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  })
}

/** Issue a short-lived signed timestamp so POST can enforce a minimum fill time. */
export const GET: APIRoute = async ({ request }) => {
  if (!isAllowedBrowserOrigin(request)) {
    return json(403, { error: 'Invalid request.' })
  }

  if (consumeRateLimit(`challenge:${clientIp(request)}`, CHALLENGE_LIMIT)) {
    return json(429, { error: 'Too many requests. Try again later.' })
  }

  const secret = hmacSecret()
  if (!secret) {
    return json(503, { error: 'Signup is not configured yet.' })
  }

  return json(200, { issued: issueFillToken(secret) })
}
