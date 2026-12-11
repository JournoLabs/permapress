import { ApiError, apiFetch, apiResponse } from '~/helpers/permapressApi'

/**
 * permapress-api's handles endpoints (0281–0285, 0303), behind the `handles` flag. The API answers a
 * refusal as `{ error, reason }`: `error` is a code, `reason` the sentence the app shows. Those
 * come back as a `HandleRefusal`; anything else throws `ApiError`.
 */

export type HandleSchema = 'identity' | 'publication' | 'portfolio'

export type HandleRow = {
  handle: string
  seedUid: string
  schema: HandleSchema
  /** Premium's included claim, or bought once (0303). */
  kind: 'included' | 'bought'
  /** ISO 8601. */
  claimedAt: string
  retiredAt: string | null
  /** When a retired handle stops opening its page (0284). */
  opensUntil: string | null
  /** Changes of page left in the rolling year (0303). */
  changesLeft: number
  /** ISO 8601: when the next change opens, while none are left. */
  nextChangeOn: string | null
}

export type HandlesList = {
  handles: HandleRow[]
  /** Handles that come with the account: 1 with Premium, else 0. */
  included: number
  /** Whether Premium's included claim has been used, retired or not: 0 or 1. */
  used: number
  /** Whether this deployment sells handles (0303). */
  purchaseAvailable: boolean
}

export type HandleCheck = {
  handle: string
  answer: 'available' | 'taken' | 'invalid' | 'reserved'
  /** The sentence for anything but `available`. */
  reason: string | null
}

export type HandleRefusal = {
  refused: true
  /** `taken`, `invalid`, `reserved`, `purchase_required`, `target`, `chain_unavailable`,
   * `retired`, `undo_expired`, `bought`, `no_changes_left`. */
  error: string
  reason: string
  status: number
}

const REFUSALS = [400, 402, 403, 409, 422, 503]

async function refusalOr<T>(res: Response): Promise<T | HandleRefusal> {
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T
  const body = (await res.json().catch(() => null)) as { error?: unknown; reason?: unknown } | null
  if (typeof body?.error === 'string' && typeof body.reason === 'string') {
    return { refused: true, error: body.error, reason: body.reason, status: res.status }
  }
  throw new ApiError(`Handles failed (${res.status})`, res.status)
}

export function isRefusal(value: unknown): value is HandleRefusal {
  return typeof value === 'object' && value !== null && (value as HandleRefusal).refused === true
}

const path = (handle: string) => `/api/handles/${encodeURIComponent(handle)}`

export function fetchHandles(token: string): Promise<HandlesList> {
  return apiFetch('/api/handles', { token, what: 'Handles' })
}

export function checkHandle(token: string, handle: string): Promise<HandleCheck> {
  const qs = new URLSearchParams({ handle })
  return apiFetch(`/api/handles/check?${qs}`, { token, what: 'Handle check' })
}

export async function claimHandle(token: string, handle: string, seedUid: string): Promise<HandleRow | HandleRefusal> {
  const res = await apiResponse('/api/handles', {
    token,
    body: { handle, seedUid },
    what: 'Claim',
    pass: REFUSALS,
  })
  return refusalOr<HandleRow>(res)
}

export async function pointHandle(token: string, handle: string, seedUid: string): Promise<HandleRow | HandleRefusal> {
  const res = await apiResponse(path(handle), {
    token,
    method: 'PATCH',
    body: { seedUid },
    what: 'Point',
    pass: REFUSALS,
  })
  return refusalOr<HandleRow>(res)
}

/** Retire a handle (0284, 0303): it opens its page for a year. No money comes back. */
export async function retireHandle(token: string, handle: string): Promise<HandleRow | HandleRefusal> {
  const res = await apiResponse(`${path(handle)}/retire`, { token, method: 'POST', what: 'Retire', pass: REFUSALS })
  return refusalOr<HandleRow>(res)
}

/** Buy a handle in Stripe Checkout (0303): the URL to open, or why it can't be bought. */
export async function buyHandle(
  token: string,
  handle: string,
  seedUid: string,
  successUrl: string,
  cancelUrl: string,
): Promise<{ url: string } | HandleRefusal> {
  const res = await apiResponse('/api/billing/checkout', {
    token,
    body: { purchase: 'handle', handle, seedUid, successUrl, cancelUrl },
    what: 'Checkout',
    pass: REFUSALS,
  })
  return refusalOr<{ url: string }>(res)
}

/** Undo of an included claim, inside its first minute (0285). A bought claim has none. */
export async function undoClaim(token: string, handle: string): Promise<void | HandleRefusal> {
  const res = await apiResponse(path(handle), { token, method: 'DELETE', what: 'Undo', pass: REFUSALS })
  return refusalOr<void>(res)
}
