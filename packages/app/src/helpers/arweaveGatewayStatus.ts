import { probeGateway } from '@seedprotocol/arweave'
import { resolvePermapressSeedGatewayEndpoints } from '~/helpers/resolvePermapressSeedGatewayEndpoints'
import { withTimeoutSignal } from '~/helpers/timeoutSignal'
import { isDesktopRuntime } from '~/platform/runtimeEnv'

const PROBE_TIMEOUT_MS = 5_000

/**
 * The status reads through the HTTP gateway config (`readPrimary`), so a reachable result is
 * always the HTTP path; Hyper reachability is the separate probe below.
 */
export type ArweaveGatewayStatusResult = {
  reachable: boolean
  arweaveBaseUrl: string | null
  /** Hyper sidecar/proxy `/info` when configured; `null` when transport has no Hyper path. */
  hyperReachable: boolean | null
  hyperBaseUrl: string | null
  error?: string
}

/**
 * GET `{baseUrl}/info`, healthy on 2xx + a JSON object. `recordCircuit: false` keeps the result
 * out of the SDK's per-host circuit breaker: a failed 30 s status poll mustn't make the read path
 * skip the host.
 */
function probeGatewayInfo(baseUrl: string, signal?: AbortSignal): Promise<boolean> {
  return probeGateway(baseUrl, { signal, timeoutMs: PROBE_TIMEOUT_MS, recordCircuit: false })
}

/** Hover copy for the separate Hyper probe — omitted when Hyper is not configured. */
export function labelForHyperGatewayProbe(
  hyperReachable: boolean | null,
): string | null {
  if (hyperReachable === null) return null
  if (hyperReachable) {
    return isDesktopRuntime()
      ? 'Hyper: Connected via local sidecar'
      : 'Hyper: Connected via gateway proxy'
  }
  return 'Hyper: Unavailable'
}

/**
 * Resolve the configured Seed gateway path (same as app bootstrap) and probe `/info`
 * on the effective HTTP `arweaveBaseUrl`, plus the Hyper read gateway when configured.
 */
export async function probeConfiguredArweaveGateway(
  signal?: AbortSignal,
): Promise<ArweaveGatewayStatusResult> {
  try {
    const timeout = withTimeoutSignal(signal, PROBE_TIMEOUT_MS)
    let resolved
    let hyperReadBaseUrl: string | null = null
    try {
      const endpoints = await resolvePermapressSeedGatewayEndpoints({
        resolvePublish: false,
        signal: timeout.signal,
      })
      resolved = endpoints.readPrimary
      hyperReadBaseUrl = endpoints.hyperReadBaseUrl
    } finally {
      timeout.dispose()
    }

    if (signal?.aborted) {
      return {
        reachable: false,
        arweaveBaseUrl: resolved.arweaveBaseUrl,
        hyperReachable: null,
        hyperBaseUrl: hyperReadBaseUrl,
        error: 'Aborted',
      }
    }

    const [reachable, hyperReachable] = await Promise.all([
      probeGatewayInfo(resolved.arweaveBaseUrl, signal),
      hyperReadBaseUrl
        ? probeGatewayInfo(hyperReadBaseUrl, signal)
        : Promise.resolve(null),
    ])

    return {
      reachable,
      arweaveBaseUrl: resolved.arweaveBaseUrl,
      hyperReachable,
      hyperBaseUrl: hyperReadBaseUrl,
      ...(reachable ? {} : { error: 'Gateway /info did not respond successfully' }),
    }
  } catch (err) {
    if (signal?.aborted) {
      return {
        reachable: false,
        arweaveBaseUrl: null,
        hyperReachable: null,
        hyperBaseUrl: null,
        error: 'Aborted',
      }
    }
    const message = err instanceof Error ? err.message : String(err)
    return {
      reachable: false,
      arweaveBaseUrl: null,
      hyperReachable: null,
      hyperBaseUrl: null,
      error: message,
    }
  }
}
