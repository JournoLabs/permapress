import { DEFAULT_PUBLIC_HOST } from '@permapress/imprint'
import { apiFetch } from '~/helpers/permapressApi'
import { isDesktopRuntime, readRuntimeEnv } from '~/platform/runtimeEnv'

export const BETA_JWT_STORAGE_KEY = 'permapress_beta_jwt'

const DEFAULT_MARKETING_ORIGIN = `https://${DEFAULT_PUBLIC_HOST}`

/**
 * Private beta invite gate (web only). Enable with `VITE_BETA_GATE_ENABLED=1`.
 * Desktop never gates. When off, the route tree is unchanged.
 */
export function isBetaGateEnabled(): boolean {
  if (isDesktopRuntime()) return false
  const flag = readRuntimeEnv('BETA_GATE_ENABLED')?.toLowerCase()
  return flag === '1' || flag === 'true' || flag === 'on'
}

export function getMarketingApplyUrl(): string {
  const origin = (readRuntimeEnv('MARKETING_ORIGIN') ?? DEFAULT_MARKETING_ORIGIN).replace(/\/$/, '')
  return `${origin}/#apply`
}

export function readBetaToken(): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem(BETA_JWT_STORAGE_KEY)
  } catch {
    return null
  }
}

/** Best effort: where storage refuses it, the invite lasts until the page reloads. */
export function writeBetaToken(token: string): void {
  try {
    localStorage.setItem(BETA_JWT_STORAGE_KEY, token)
  } catch {
    /* ignore */
  }
}

export function clearBetaToken(): void {
  try {
    localStorage.removeItem(BETA_JWT_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

export async function redeemBetaInvite(code: string): Promise<{ token: string }> {
  const data = await apiFetch<{ token?: unknown }>('/api/beta/redeem', {
    api: 'beta',
    body: { code },
    fallback: 'That invite code did not work.',
  })
  if (!data.token || typeof data.token !== 'string') {
    throw new Error('Invite service returned an incomplete response.')
  }
  return { token: data.token }
}

export async function fetchBetaStatus(token: string): Promise<{ unlocked: true }> {
  const data = await apiFetch<{ unlocked?: boolean }>('/api/beta/status', {
    api: 'beta',
    token,
    fallback: 'Invite session is no longer valid.',
  })
  if (data.unlocked !== true) {
    throw new Error('Invite session is no longer valid.')
  }
  return { unlocked: true }
}
