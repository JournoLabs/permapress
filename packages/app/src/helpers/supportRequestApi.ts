import { apiFetch } from '~/helpers/permapressApi'

/** The actions a support request may name (0261, 0313), in the order they run. */
export type SupportActionKey =
  | 'remove_old_key'
  | 'renew_automation'
  | 'turn_feeds_on'
  | 'retry_failed'
  | 'support_access_on'

/** One action as the owner reads it. The server writes the words; the app never does. */
export type SupportRequestAction = {
  key: SupportActionKey
  title: string
  sentence: string
  verb: string
  doing: string
  finished: string
  failed: string
  /** The server can already see it done. */
  done: boolean
  /** `retry_failed`: the first few titles, how many more, and the runs to try again. */
  titles?: string[]
  moreCount?: number
  runs?: { pipelineId: number; runId: number }[]
  /** `turn_feeds_on`: every feed it turns back on, by name (0313). */
  feeds?: { pipelineId: number; name: string }[]
}

export type SupportRequest = {
  id: number
  createdAt: string
  seenAt: string | null
  actions: SupportRequestAction[]
}

/** The wallet's open request, or null. Billing JWT only: support mode never sees one. */
export async function fetchSupportRequest(token: string): Promise<SupportRequest | null> {
  const body = await apiFetch<{ request: SupportRequest | null }>('/api/support-requests/current', {
    token,
    what: 'Support request',
  })
  return body.request
}

export function markSupportRequestSeen(token: string, requestId: number): Promise<{ seenAt: string }> {
  return apiFetch(`/api/support-requests/${requestId}/seen`, {
    token,
    method: 'POST',
    body: {},
    what: 'Support request',
  })
}

/** What one action did. The answer is the server's check: `done` only when it can see it. */
export function reportSupportAction(
  token: string,
  requestId: number,
  action: SupportActionKey,
  outcome: { ok: true } | { ok: false; error: string },
): Promise<{ done: boolean; requestDone: boolean }> {
  return apiFetch(`/api/support-requests/${requestId}/report`, {
    token,
    body: { action, ...outcome },
    what: 'Support request',
  })
}
