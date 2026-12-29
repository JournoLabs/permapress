import { apiFetch, apiResponse } from '~/helpers/permapressApi'
import type { LoginPayload } from '~/wallet/loginMessage'

export type BillingStatusResponse =
  | {
      status: 'none'
      currentPeriodEnd: null
      cancelAtPeriodEnd: false
    }
  | {
      status: string
      currentPeriodEnd: number | null
      cancelAtPeriodEnd: boolean
    }

/** The API's `/health`, under `/api/` (0260). `sha`, `version` and `seedSdk` are null outside a deploy. */
export type ApiVersionResponse = {
  sha: string | null
  version: string | null
  seedSdk: string | null
  /** What this deployment can serve (0171); read by `~/helpers/apiCapabilities`. */
  capabilities?: unknown
  /** `development`, `staging` or `production` (0291). Missing from an API older than 0291. */
  environment?: string
}

export function fetchApiVersion(): Promise<ApiVersionResponse> {
  return apiFetch('/api/version', { what: 'Version' })
}

/**
 * The tester-only flags on for this token's wallet (0305): `/api/auth/features`. Flags on for
 * everyone aren't listed. Rejects when the API doesn't answer; `testerFeaturesFor` reads that as none.
 */
export async function fetchTesterFeatures(token: string): Promise<ReadonlySet<string>> {
  const body = await apiFetch<{ features?: unknown }>('/api/auth/features', { token, what: 'Features' })
  const list = Array.isArray(body?.features) ? body.features : []
  return new Set(list.filter((f): f is string => typeof f === 'string'))
}

export async function fetchBillingAuthPayload(address: string, chainId?: number): Promise<LoginPayload> {
  const qs = new URLSearchParams({ address })
  if (chainId != null) qs.set('chainId', String(chainId))
  const data = await apiFetch<{ payload: LoginPayload }>(`/api/auth/payload?${qs}`, {
    what: 'Auth payload',
  })
  return data.payload
}

export async function loginBillingSession(payload: LoginPayload, signature: string): Promise<string> {
  const data = await apiFetch<{ token: string }>('/api/auth/login', {
    body: { payload, signature },
    what: 'Login',
  })
  return data.token
}

export function fetchBillingStatus(token: string): Promise<BillingStatusResponse> {
  return apiFetch('/api/billing/status', { token, what: 'Status' })
}

export async function createBillingCheckout(
  token: string,
  successUrl: string,
  cancelUrl: string,
): Promise<string> {
  const data = await apiFetch<{ url: string }>('/api/billing/checkout', {
    token,
    body: { successUrl, cancelUrl },
    what: 'Checkout',
  })
  return data.url
}

export async function createBillingPortal(token: string, returnUrl: string): Promise<string> {
  const data = await apiFetch<{ url: string }>('/api/billing/portal', {
    token,
    body: { returnUrl },
    what: 'Portal',
  })
  return data.url
}

/** What a wallet has uploaded in the last 30 days, and may (0354). */
export type PublishAllowance = {
  usedBytes: number
  limitBytes: number
  /** When its oldest upload stops counting; null when none counts. */
  freesAt: string | null
}

/** Null where there is no allowance. */
export async function fetchPublishAllowance(token: string): Promise<PublishAllowance | null> {
  const res = await apiResponse('/api/publish/allowance', {
    token,
    what: 'Publishing allowance',
    pass: [404],
  })
  if (res.status === 404) return null
  return res.json() as Promise<PublishAllowance>
}

/** The pass one publish uploads with; null where there is no allowance. */
export async function requestPublishPass(token: string, bytes?: number): Promise<string | null> {
  const res = await apiResponse('/api/publish/passes', {
    token,
    body: { bytes },
    what: 'Upload pass',
    pass: [404],
  })
  if (res.status === 404) return null
  return ((await res.json()) as { pass: string }).pass
}

/** The owner's switches over PermaPress support (0219). */
export type SupportAccessResponse = {
  enabled: boolean
  canCreate: boolean
  canTurnOn: boolean
  updatedAt: string | null
}

export type SupportAccessUpdate = Partial<Pick<SupportAccessResponse, 'enabled' | 'canCreate' | 'canTurnOn'>>

/** Null when the wallet was never Premium: there is no support access to show. */
export async function fetchSupportAccess(token: string): Promise<SupportAccessResponse | null> {
  const res = await apiResponse('/api/auto-publish/support-access', {
    token,
    what: 'Support access',
    pass: [404],
  })
  if (res.status === 404) return null
  return res.json() as Promise<SupportAccessResponse>
}

export function updateSupportAccess(
  token: string,
  body: SupportAccessUpdate,
): Promise<SupportAccessResponse> {
  return apiFetch('/api/auto-publish/support-access', {
    token,
    method: 'PUT',
    body,
    what: 'Support access',
  })
}

/** Where PermaPress email goes and which emails are on (0221). Address is the Stripe customer's. */
export type NotificationsResponse = {
  address: string | null
  /**
   * `republish`: when a Re-publish finishes, or the server pauses it. `feedLink`: when items are
   * held because their site doesn't link back (0345). Absent on older servers.
   */
  preferences: { supportChanges: boolean; supportRequests: boolean; republish?: boolean; feedLink?: boolean }
}

export function fetchNotifications(token: string): Promise<NotificationsResponse> {
  return apiFetch('/api/notifications', { token, what: 'Notifications' })
}

export function updateNotifications(
  token: string,
  body: Partial<NotificationsResponse['preferences']>,
): Promise<NotificationsResponse> {
  return apiFetch('/api/notifications', { token, method: 'PUT', body, what: 'Notifications' })
}

/** The managed account that attests this wallet's records, so support mode can find them (0219). */
export async function reportManagedAccount(token: string, managedAddress: string): Promise<void> {
  await apiResponse('/api/auto-publish/managed-account', {
    token,
    method: 'PUT',
    body: { managedAddress },
    what: 'Managed account',
  })
}

/** What support mode draws from (0219, 0224). Support tokens only. */
export type SupportSessionResponse = {
  ownerAddress: string
  /** The wallet and its managed accounts: the owner's records are attested by one of these. */
  attesters: string[]
  staffName: string | null
  canCreate: boolean
  canTurnOn: boolean
  premium: boolean
  grantActive: boolean
}

export function fetchSupportSession(token: string): Promise<SupportSessionResponse> {
  return apiFetch('/api/auto-publish/support/session', { token, what: 'Support session' })
}
