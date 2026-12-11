import { decodeSupportTokenClaims } from '~/helpers/jwtPayload'

/**
 * The support token staff arrive with (0219): `#support=<token>` on the URL the admin's
 * **Open in app** redirects to. Kept for this tab only, and taken off the URL at once so it
 * isn't bookmarked, shared or left in history.
 */
const STORAGE_KEY = 'permapress_support_token'

/** Read `#support=` from the location, keep it for the tab, and strip it from the URL. */
export function captureSupportToken(): void {
  if (typeof window === 'undefined') return
  const match = /^#support=([^&]+)/.exec(window.location.hash)
  if (!match) return
  const token = decodeURIComponent(match[1])
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  if (!decodeSupportTokenClaims(token)) return
  try {
    sessionStorage.setItem(STORAGE_KEY, token)
  } catch {
    /* private mode: support mode needs the token kept */
  }
}

/** The tab's support token while it hasn't expired; null otherwise. */
export function readSupportToken(now: number = Date.now()): string | null {
  let token: string | null = null
  try {
    token = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (!token) return null
  const claims = decodeSupportTokenClaims(token)
  if (!claims || claims.exp * 1000 <= now) return null
  return token
}

export function clearSupportToken(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}
