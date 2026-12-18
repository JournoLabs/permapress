import type { APIRoute } from 'astro'
import { BETA_PLATFORM_SET } from '../../lib/marketing/beta'
import {
  clientIp,
  fillTokenError,
  hmacSecret,
  isAllowedBrowserOrigin,
  isGarbageWhat,
  isSuspiciousGmail,
} from '../../lib/marketing/betaSignupGuard'
import { consumeRateLimit, SIGNUP_LIMIT } from '../../lib/marketing/betaSignupRateLimit'

export const prerender = false

/** Baserow field names — create these exactly on the beta signups table. */
const FIELD = {
  email: 'Email',
  platform: 'Platform',
  what: 'What you publish',
} as const

type Body = {
  email?: unknown
  platform?: unknown
  what?: unknown
  /** Honeypot — must be empty. */
  company?: unknown
  /** Signed fill token from GET /api/beta-signup-challenge. */
  issued?: unknown
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Silent success — do not teach scrapers which check fired. */
function swallow() {
  return json(200, { ok: true })
}

function trimString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > max) return null
  return trimmed
}

export const POST: APIRoute = async ({ request }) => {
  if (!isAllowedBrowserOrigin(request)) {
    return json(403, { error: 'Invalid request.' })
  }

  const ip = clientIp(request)
  if (consumeRateLimit(ip, SIGNUP_LIMIT)) {
    return json(429, { error: 'Too many applications from this network. Try again later.' })
  }

  const apiUrl = (process.env.BASEROW_API_URL ?? import.meta.env.BASEROW_API_URL)?.replace(
    /\/$/,
    '',
  )
  const token = process.env.BASEROW_DATABASE_TOKEN ?? import.meta.env.BASEROW_DATABASE_TOKEN
  const tableId = process.env.BASEROW_BETA_TABLE_ID ?? import.meta.env.BASEROW_BETA_TABLE_ID

  if (!apiUrl || !token || !tableId) {
    console.error('beta-signup: missing BASEROW_API_URL, BASEROW_DATABASE_TOKEN, or BASEROW_BETA_TABLE_ID')
    return json(503, { error: 'Signup is not configured yet.' })
  }

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return json(400, { error: 'Invalid request.' })
  }

  // Honeypot filled → pretend success.
  if (typeof body.company === 'string' && body.company.trim()) {
    return swallow()
  }

  const secret = hmacSecret()
  if (secret) {
    const fillErr = fillTokenError(body.issued, secret)
    if (fillErr === 'too_fast') {
      return json(400, { error: 'Please wait a moment and try again.' })
    }
    if (fillErr) {
      return json(400, { error: 'Invalid request. Refresh the page and try again.' })
    }
  }

  const email = trimString(body.email, 254)
  const platform = trimString(body.platform, 80)
  const whatRaw = typeof body.what === 'string' ? body.what.trim() : ''
  const what = whatRaw.length > 0 ? whatRaw.slice(0, 500) : ''

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(400, { error: 'Enter a valid email address.' })
  }
  if (isSuspiciousGmail(email)) {
    return swallow()
  }
  if (!platform || !BETA_PLATFORM_SET.has(platform)) {
    return json(400, { error: 'Choose where you publish now.' })
  }
  if (isGarbageWhat(what)) {
    return swallow()
  }

  const row: Record<string, string> = {
    [FIELD.email]: email,
    [FIELD.platform]: platform,
  }
  if (what) row[FIELD.what] = what

  const url = `${apiUrl}/api/database/rows/table/${tableId}/?user_field_names=true`

  let upstream: Response
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Token ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(row),
    })
  } catch (err) {
    console.error('beta-signup: Baserow request failed', err)
    return json(502, { error: 'Could not reach the signup service. Try again in a moment.' })
  }

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => '')
    console.error('beta-signup: Baserow error', upstream.status, detail.slice(0, 500))
    return json(502, { error: 'Could not save your application. Try again in a moment.' })
  }

  return json(200, { ok: true })
}
