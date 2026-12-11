/**
 * Decode JWT payload (middle segment) without verification — only for comparing `sub` to the
 * connected wallet. API calls still send the token to the server for real verification.
 */
export function decodeJwtPayloadSub(token: string): string | null {
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(b64)
    const payload = JSON.parse(json) as { sub?: string }
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

/**
 * True once the token's `exp` has passed, or when it has none or can't be read. The server would
 * refuse it with 401; checking here keeps a week-old stored token from being sent at all.
 */
export function isJwtExpired(token: string, nowMs: number = Date.now()): boolean {
  try {
    const parts = token.split('.')
    if (parts.length < 2) return true
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(b64)) as { exp?: number }
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= nowMs
  } catch {
    return true
  }
}

/** The claims a support token carries (0219). Null for any other token. */
export function decodeSupportTokenClaims(
  token: string,
): { actFor: string; exp: number } | null {
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(b64)) as { typ?: string; act_for?: string; exp?: number }
    if (payload.typ !== 'support' || typeof payload.act_for !== 'string') return null
    return { actFor: payload.act_for.toLowerCase(), exp: typeof payload.exp === 'number' ? payload.exp : 0 }
  } catch {
    return null
  }
}
