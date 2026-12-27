/**
 * Asking the host whether a post's page is up before offering View page (0290). The Reader's
 * `/posts/live` runs the lookup its post routes run and is never cached, so asking early never
 * caches a 404 for anyone.
 */

/** Published longer ago than this, the page is assumed up and nobody asks. */
export const PROBE_RECENT_MS = 30 * 60_000
/** How long to keep asking before saying the page isn't up yet. */
export const PROBE_WINDOW_MS = 3 * 60_000

/** Asks in flight at once, over every row and page of the app; the rest wait their turn. */
export const MAX_ASKING = 4
/**
 * Unreadable answers in a row, with no readable one before them, after which the app links as 0182
 * did: this host can't be asked, and asking longer won't change that.
 */
export const UNREADABLE_ASKS = 3
/** An ask the host hasn't answered by now gives its turn up and counts as unreadable. */
const ASK_TIMEOUT_MS = 20_000

const BACKOFF_MS = [2_000, 3_000, 5_000, 8_000]
const STEADY_MS = 10_000

/** Wait before attempt `n` (0-based); the first ask is immediate. */
export function probeDelay(attempt: number): number {
  if (attempt <= 0) return 0
  return BACKOFF_MS[attempt - 1] ?? STEADY_MS
}

/** True when any of the times (ms or ISO) is within PROBE_RECENT_MS of now. */
export function isRecent(
  times: ReadonlyArray<number | string | null | undefined>,
  now = Date.now(),
): boolean {
  return times.some((at) => {
    if (at == null) return false
    const ms = typeof at === 'string' ? Date.parse(at) : at
    return Number.isFinite(ms) && now - ms < PROBE_RECENT_MS
  })
}

export type HostAnswer =
  | { kind: 'ready'; url: string }
  | { kind: 'not_yet' }
  /**
   * Not the probe's answer: a host that predates 0290, one behind a login, or a failed request. A
   * browser reports all three alike, since such a response lets no other origin read it.
   */
  | { kind: 'unreadable' }

/** Reads one answer from the host's probe. Its 503 is `not_yet`: the indexer failed, keep asking. */
export function readHostAnswer(hostOrigin: string, body: unknown): HostAnswer {
  const answer = body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  if (!answer || typeof answer.ready !== 'boolean') return { kind: 'unreadable' }
  if (answer.ready && typeof answer.path === 'string' && /^\/(?!\/)/.test(answer.path)) {
    return { kind: 'ready', url: `${hostOrigin.replace(/\/$/, '')}${answer.path}` }
  }
  return { kind: 'not_yet' }
}

export function probeUrl(hostOrigin: string, seedUid: string): string {
  return `${hostOrigin.replace(/\/$/, '')}/posts/live?post=${encodeURIComponent(seedUid)}`
}

let asking = 0
const queue: (() => void)[] = []

/** Resolves when this ask may go, first come first served; rejects if it is aborted while waiting. */
function takeTurn(signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted()
  if (asking < MAX_ASKING) {
    asking++
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const go = () => {
      signal?.removeEventListener('abort', leave)
      resolve()
    }
    const leave = () => {
      queue.splice(queue.indexOf(go), 1)
      reject(signal?.reason)
    }
    queue.push(go)
    signal?.addEventListener('abort', leave, { once: true })
  })
}

/** Hands the turn to the next ask in line, so `asking` only falls when nobody waits. */
function endTurn(): void {
  const next = queue.shift()
  if (next) next()
  else asking--
}

/** One ask, in its turn. Throws only when `signal` aborts. */
export async function askHost(
  hostOrigin: string,
  seedUid: string,
  signal?: AbortSignal,
): Promise<HostAnswer> {
  await takeTurn(signal)
  const timeout = AbortSignal.timeout(ASK_TIMEOUT_MS)
  try {
    const res = await fetch(probeUrl(hostOrigin, seedUid), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      cache: 'no-store',
    })
    const body = await res.json().catch(() => null)
    return readHostAnswer(hostOrigin, body)
  } catch (err) {
    if (signal?.aborted) throw err
    return { kind: 'unreadable' }
  } finally {
    endTurn()
  }
}

/**
 * Pages confirmed up this session: the host's address by the one built here. Keyed by address, not
 * by seed, so a rename or a move to another title is asked about again.
 */
const confirmed = new Map<string, string>()

export function confirmedPageUrl(url: string): string | undefined {
  return confirmed.get(url)
}

export function rememberPageUrl(url: string, hostUrl: string): void {
  confirmed.set(url, hostUrl)
}
