import { createHmac, timingSafeEqual } from 'node:crypto'

/** Hosts allowed to POST the beta signup form (Origin / Referer). */
const ALLOWED_HOSTS = new Set([
  'permapress.xyz',
  'www.permapress.xyz',
  'local.permapress.xyz',
  'localhost',
  '127.0.0.1',
])

const MIN_FILL_MS = 2_500
const MAX_FILL_MS = 2 * 60 * 60 * 1000

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return (
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('cf-connecting-ip')?.trim() ||
    'unknown'
  )
}

function hostAllowed(hostname: string): boolean {
  return ALLOWED_HOSTS.has(hostname.toLowerCase())
}

/** Require a same-origin browser fetch, or Origin / Referer from an allowed host. */
export function isAllowedBrowserOrigin(request: Request): boolean {
  // Same-origin fetch() often omits Origin on GET; browsers still send Sec-Fetch-Site.
  if (request.headers.get('sec-fetch-site') === 'same-origin') return true

  const origin = request.headers.get('origin')
  if (origin) {
    try {
      return hostAllowed(new URL(origin).hostname)
    } catch {
      return false
    }
  }
  const referer = request.headers.get('referer')
  if (referer) {
    try {
      return hostAllowed(new URL(referer).hostname)
    } catch {
      return false
    }
  }
  return false
}

/**
 * Gmail ignores dots; bots often generate `a.b.c.d.e.N@gmail.com`.
 * Allow normal `first.last@gmail.com` (one or two dots).
 */
export function isSuspiciousGmail(email: string): boolean {
  const match = email.toLowerCase().match(/^([^@]+)@(gmail|googlemail)\.com$/)
  if (!match) return false
  const local = match[1]!.replace(/\+.*$/, '')
  const dots = (local.match(/\./g) ?? []).length
  if (dots >= 4) return true
  const parts = local.split('.')
  if (parts.length >= 4) {
    const singleLetter = parts.filter((p) => p.length <= 1).length
    if (singleLetter >= 3) return true
  }
  return false
}

/**
 * Optional "what you publish" that is a single alphanumeric run (no spaces /
 * punctuation) — typical of random tokens, never a sentence or URL.
 */
export function isGarbageWhat(what: string): boolean {
  if (!what) return false
  return /^[A-Za-z0-9]{12,}$/.test(what)
}

export function hmacSecret(): string | null {
  const dedicated = (process.env.BETA_SIGNUP_SECRET ?? import.meta.env.BETA_SIGNUP_SECRET)?.trim()
  if (dedicated) return dedicated
  const baserow = (
    process.env.BASEROW_DATABASE_TOKEN ?? import.meta.env.BASEROW_DATABASE_TOKEN
  )?.trim()
  return baserow || null
}

export function issueFillToken(secret: string, now = Date.now()): string {
  const payload = String(now)
  const sig = createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

/** Returns null when the token is valid and the fill window is acceptable. */
export function fillTokenError(
  token: unknown,
  secret: string,
  now = Date.now(),
): 'missing' | 'invalid' | 'too_fast' | 'expired' | null {
  if (typeof token !== 'string' || !token) return 'missing'
  const dot = token.indexOf('.')
  if (dot <= 0) return 'invalid'
  const payload = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  if (!sig) return 'invalid'
  const expected = createHmac('sha256', secret).update(payload).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return 'invalid'
  const issued = Number(payload)
  if (!Number.isFinite(issued)) return 'invalid'
  const age = now - issued
  if (age < MIN_FILL_MS) return 'too_fast'
  if (age > MAX_FILL_MS) return 'expired'
  return null
}
