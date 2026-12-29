import { isArweaveTxId } from '@permapress/imprint'
import {
  beginGatewayHostHalfOpenProbe,
  configureGatewayCircuitBreaker,
  getArweaveReadBaseUrls,
  getGatewayHostCircuitState,
  parseArweaveTransactionLink,
  recordGatewayHostFailure,
  recordGatewayHostSuccess,
  setPreferredArweaveReadBaseUrls,
} from '@seedprotocol/arweave'
import { installGatewayFetch } from './gatewayFetch'

/** The host's media route (0239): `/media/{tx}` redirects to a gateway that has the transaction. */
export const MEDIA_ROUTE_PATH = '/media'

/** Per gateway. A hung gateway must not hold up the next one. */
const PROBE_TIMEOUT_MS = 3000
/**
 * The SDK's breaker opens a gateway for 60 s after one failure. Only two of the four read bases
 * hold most media, so one slow answer from each turned every image on a warm instance into a 504
 * for a minute.
 */
const CIRCUIT_FAILURE_THRESHOLD = 3
const CIRCUIT_OPEN_MS = 15_000

/** The tx id of a `/media/{tx}` path, or null. */
export function mediaRouteTx(url: string): string | null {
  const prefix = `${MEDIA_ROUTE_PATH}/`
  if (!url.startsWith(prefix)) return null
  const tx = url.slice(prefix.length).split(/[?#]/)[0]
  return isArweaveTxId(tx) ? tx : null
}

/**
 * Our gateway's HTTPS read base (`SEED_GATEWAY_READ_URL`, e.g.
 * `https://api.permapress.xyz/api/seed-gateway`). It serves an upload as soon as it accepts it.
 */
function ourGatewayReadBaseUrl(): string | null {
  const raw = process.env.SEED_GATEWAY_READ_URL
  const trimmed = raw?.trim().replace(/\/$/, '')
  return trimmed || null
}

/**
 * Make our gateway the SDK's preferred read base, so Query fetches post bodies from it first and
 * moves their Arweave links onto it (Seed ADR 0025). Read from the env on each call: tests set it.
 */
export function registerOurGateway(): void {
  installGatewayFetch()
  configureGatewayCircuitBreaker({
    failureThreshold: CIRCUIT_FAILURE_THRESHOLD,
    openDurationMs: CIRCUIT_OPEN_MS,
  })
  const ours = ourGatewayReadBaseUrl()
  setPreferredArweaveReadBaseUrls(ours ? [ours] : [])
}

/** Read bases in the order the route tries them: our gateway, then the SDK's public gateways. */
export function mediaReadBaseUrls(): string[] {
  registerOurGateway()
  return getArweaveReadBaseUrls()
}

/**
 * The tx id of a link to a whole transaction (`ar://`, `/raw/{tx}` on any host, `/{tx}` on a
 * gateway), or null. A link with anything after the id stays on its gateway.
 */
export function arweaveLinkTx(url: string): string | null {
  // Since 0.7.13 this also reads `/{tx}` under a read base's path prefix, the form Query keeps
  // when it moves a `/{tx}` link onto our gateway.
  const link = parseArweaveTransactionLink(url, { baseUrls: getArweaveReadBaseUrls() })
  return link && !link.rest ? link.transactionId : null
}

type Probe = 'found' | 'missing' | 'failed'

/**
 * `GET {base}/raw/{tx}`, body cancelled once the headers arrive. A 404 is an answer, so it closes
 * the circuit like a 2xx; a timeout, a network error or a 5xx counts against the gateway, and a 429 doesn't. A
 * half-open gateway is probed by every request, not only the first: the SDK would report it open
 * to all the others on the page while that one is in flight.
 */
async function probe(baseUrl: string, txId: string): Promise<Probe> {
  if (getGatewayHostCircuitState(baseUrl) === 'open') return 'failed'
  beginGatewayHostHalfOpenProbe(baseUrl)
  try {
    const res = await fetch(`${baseUrl}/raw/${txId}`, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    await res.body?.cancel().catch(() => {})
    // Our gateway's limit (0356), which all our readers share. The next request may pass.
    if (res.status === 429) return 'failed'
    if (res.ok || res.status === 404) recordGatewayHostSuccess(baseUrl)
    else recordGatewayHostFailure(baseUrl)
    return res.ok ? 'found' : res.status === 404 ? 'missing' : 'failed'
  } catch {
    recordGatewayHostFailure(baseUrl)
    return 'failed'
  }
}

export type MediaResolution =
  | { status: 'found'; url: string }
  /** Every gateway answered 404. */
  | { status: 'missing' }
  /** None had it and at least one didn't answer. */
  | { status: 'unavailable' }

/**
 * Try the read bases one at a time and return the `/raw/{tx}` URL of the (`attempt` + 1)th that
 * has the transaction. `attempt` is the reader's retry after an image failed on their network.
 */
export async function resolveMedia(txId: string, attempt = 0): Promise<MediaResolution> {
  let skip = attempt
  let failed = false
  for (const base of mediaReadBaseUrls()) {
    const result = await probe(base, txId)
    if (result === 'failed') failed = true
    if (result !== 'found') continue
    if (skip === 0) return { status: 'found', url: `${base}/raw/${txId}` }
    skip -= 1
  }
  return failed ? { status: 'unavailable' } : { status: 'missing' }
}
