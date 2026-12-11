import { readRuntimeEnv } from '~/platform/runtimeEnv'

/**
 * The one client for permapress-api: base URL, Bearer header, JSON body and error parsing.
 * The server answers errors as JSON `{ error }`; `ApiError` carries that text and the status.
 */

/** No trailing slash; `''` means same-origin (the Vite or Vercel `/api/*` proxy). */
function apiOrigin(raw: string | undefined): string {
  if (!raw || raw === '/') return ''
  return raw.replace(/\/$/, '')
}

/**
 * Premium billing (Stripe + Thirdweb Auth via same-origin `/api/*` → Django).
 * Enable with `VITE_BILLING_ENABLED=1`, or by setting `VITE_BILLING_API_BASE_URL`
 * (empty / omitted base = same-origin; absolute URL for desktop → app host proxy).
 */
export function isBillingEnabled(): boolean {
  const flag = readRuntimeEnv('BILLING_ENABLED')?.toLowerCase()
  if (flag === '0' || flag === 'false' || flag === 'off') return false
  if (flag === '1' || flag === 'true' || flag === 'on') return true
  return import.meta.env.VITE_BILLING_API_BASE_URL !== undefined
}

/**
 * Origin for every signed-in call (billing, Auto-publish, portfolio, support, notifications).
 * `null` when billing is disabled.
 */
export function getBillingApiBaseUrl(): string | null {
  return isBillingEnabled() ? apiOrigin(readRuntimeEnv('BILLING_API_BASE_URL')) : null
}

/** The invite gate's origin. Set apart from billing: the gate runs with billing off. */
function betaApiBaseUrl(): string {
  return apiOrigin(readRuntimeEnv('BETA_API_BASE_URL'))
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type ApiRequest = {
  /** Billing JWT (or support token), sent as `Authorization: Bearer`. */
  token?: string
  /** Default GET, or POST when there is a body. */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** Sent as JSON. */
  body?: unknown
  /** Names the call in the fallback message, `${what} failed (status)`. Default `Request`. */
  what?: string
  /** The whole message when the server names no error. Wins over `what`. */
  fallback?: string
  /** Statuses handed back to the caller instead of thrown. */
  pass?: number[]
  /** `beta` is the invite gate's origin. */
  api?: 'billing' | 'beta'
}

/** Absolute (or same-origin) URL for an API path. Throws when billing is disabled. */
export function apiUrl(path: string, api: ApiRequest['api'] = 'billing'): string {
  const base = api === 'beta' ? betaApiBaseUrl() : getBillingApiBaseUrl()
  if (base === null) {
    throw new Error('Billing API is not configured (set VITE_BILLING_ENABLED=1).')
  }
  return `${base}${path}`
}

/** Absolute URL for a short-lived media proxy path from a resolve response. */
export function resolveMediaAbsoluteUrl(mediaProxyUrl: string): string {
  if (mediaProxyUrl.startsWith('http://') || mediaProxyUrl.startsWith('https://')) {
    return mediaProxyUrl
  }
  return apiUrl(mediaProxyUrl.startsWith('/') ? mediaProxyUrl : `/${mediaProxyUrl}`)
}

async function apiError(res: Response, request: ApiRequest): Promise<ApiError> {
  const text = await res.text().catch(() => '')
  try {
    const { error } = JSON.parse(text) as { error?: unknown }
    if (typeof error === 'string' && error.trim()) return new ApiError(error.trim(), res.status)
  } catch {
    // Not JSON: a proxy's HTML or plain-text page says nothing the author can use.
  }
  return new ApiError(
    request.fallback ?? `${request.what ?? 'Request'} failed (${res.status})`,
    res.status,
  )
}

/** The response when it is ok or its status is in `pass`; otherwise throws `ApiError`. */
export async function apiResponse(path: string, request: ApiRequest = {}): Promise<Response> {
  const headers: Record<string, string> = {}
  if (request.token) headers.Authorization = `Bearer ${request.token}`
  const hasBody = request.body !== undefined
  if (hasBody) headers['Content-Type'] = 'application/json'
  const res = await fetch(apiUrl(path, request.api), {
    method: request.method ?? (hasBody ? 'POST' : 'GET'),
    headers,
    ...(hasBody ? { body: JSON.stringify(request.body) } : {}),
  })
  if (res.ok || request.pass?.includes(res.status)) return res
  throw await apiError(res, request)
}

/** The parsed JSON body of an ok response; otherwise throws `ApiError`. */
export async function apiFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  return (await apiResponse(path, request)).json() as Promise<T>
}
