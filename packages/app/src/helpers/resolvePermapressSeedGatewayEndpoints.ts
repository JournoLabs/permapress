import {
  resolveSeedGatewayEndpoints,
  seedGatewayConfigFromSeedConfig,
  type ResolveSeedGatewayEndpointsOptions,
  type ResolvedSeedGatewayEndpoints,
  type SeedGatewayConfig,
} from '@seedprotocol/sdk'
import { probeGateway, resolveProxyBaseUrl, resolveSidecarOrigin } from '@seedprotocol/arweave'
import { buildFullGateway } from '~/helpers/seedGatewayConfig'
import { withTimeoutSignal } from '~/helpers/timeoutSignal'
import { isDesktopRuntime } from '~/platform/runtimeEnv'

export type PermapressSeedGatewayResolution = {
  /**
   * HTTP `ARWEAVE_HOST` — `BaseArweaveClient` and the SDK's own reads, and the app's read
   * fallback after {@link hyperReadBaseUrl}.
   */
  readPrimary: ResolvedSeedGatewayEndpoints
  /** SDK resolution with proxy/sidecar (upload / publish). */
  publish: ResolvedSeedGatewayEndpoints
  /** Hyper sidecar/proxy base the app reads from first; `null` without a Hyper transport. */
  hyperReadBaseUrl: string | null
}

export type ResolvePermapressSeedGatewayOptions = ResolveSeedGatewayEndpointsOptions & {
  /** When false, skip hybrid Hyper/proxy publish probing (status checks / fast boot). */
  resolvePublish?: boolean
}

const PUBLISH_PROBE_BUDGET_MS = 2_500

/**
 * Proxy unreachable: reads use the HTTP gateway. Uploads keep `readPrimary.uploadApiBaseUrl`,
 * which is our gateway (`getUploadApiBaseUrlFromRuntime`), never seedprotocol.io, so publish
 * fails while the gateway is down rather than uploading somewhere else.
 */
function hybridHttpFallback(
  readPrimary: ResolvedSeedGatewayEndpoints,
  transport: SeedGatewayConfig['transport'],
): ResolvedSeedGatewayEndpoints {
  return {
    ...readPrimary,
    mode: transport === 'hybrid' ? 'hybrid' : 'http-gateway',
    activePath: 'hybrid-fallback-http',
  }
}

/**
 * Hybrid publish probing can block boot when Hyper/proxy is down — cap probes, fall back to HTTP.
 *
 * Browser Path B must never probe the desktop sidecar (127.0.0.1:1984). SDK hybrid resolve does
 * that after a failed proxy probe; we probe the app-server proxy only, then either adopt it with
 * `probeSidecar: false` or fall back without a sidecar attempt.
 */
async function resolvePublishEndpoints(
  fullConfig: SeedGatewayConfig,
  readPrimary: ResolvedSeedGatewayEndpoints,
  options?: ResolveSeedGatewayEndpointsOptions,
): Promise<ResolvedSeedGatewayEndpoints> {
  const transport = fullConfig.transport ?? 'http-gateway'
  if (transport === 'http-gateway') {
    return resolveSeedGatewayEndpoints(fullConfig, options)
  }

  const linked = withTimeoutSignal(options?.signal, PUBLISH_PROBE_BUDGET_MS)

  try {
    if (!isDesktopRuntime()) {
      const proxyRaw = fullConfig.proxyBaseUrl?.trim()
      if (!proxyRaw) {
        return hybridHttpFallback(readPrimary, transport)
      }

      let absolute: string
      try {
        absolute = resolveProxyBaseUrl(proxyRaw, {
          origin: options?.origin ?? browserOrigin(),
        })
      } catch {
        return hybridHttpFallback(readPrimary, transport)
      }

      // An abort from the budget resolves false without opening the proxy's circuit.
      const healthy = await probeGateway(absolute, { signal: linked.signal })
      if (!healthy) {
        return hybridHttpFallback(readPrimary, transport)
      }

      return await resolveSeedGatewayEndpoints(
        {
          ...fullConfig,
          hyper: {
            ...fullConfig.hyper,
            probeSidecar: false,
          },
        },
        { ...options, signal: linked.signal },
      )
    }

    return await resolveSeedGatewayEndpoints(fullConfig, {
      ...options,
      signal: linked.signal,
      forceSidecarProbe: true,
    })
  } catch {
    return hybridHttpFallback(readPrimary, transport)
  } finally {
    linked.dispose()
  }
}

function browserOrigin(): string | undefined {
  try {
    const origin = window.location.origin
    return typeof origin === 'string' && origin.length > 0 ? origin.replace(/\/$/, '') : undefined
  } catch {
    return undefined
  }
}

/** Resolve the Hyper/proxy base reads go to first (not probed; a failed read falls back). */
function resolveHyperReadBaseUrl(
  config: SeedGatewayConfig,
  options?: ResolveSeedGatewayEndpointsOptions,
): string | null {
  const transport = config.transport ?? 'http-gateway'
  if (transport !== 'hybrid' && transport !== 'hyper') {
    return null
  }

  if (isDesktopRuntime()) {
    return resolveSidecarOrigin(config).baseUrl
  }

  const proxyRaw = config.proxyBaseUrl?.trim()
  if (!proxyRaw) return null

  try {
    return resolveProxyBaseUrl(proxyRaw, { origin: options?.origin ?? browserOrigin() })
  } catch {
    return null
  }
}

/**
 * Permapress read policy: Hyper/proxy first, public HTTP gateway (`ARWEAVE_HOST`) on read failure.
 * Our gateway serves an upload as soon as it accepts it; public gateways 404 until it settles.
 *
 * The SDK client still initialises on plain HTTP (no proxy probe at boot, no sidecar probe on
 * web); its own `/raw/{id}` reads reach Hyper through the preferred read gateway the bootstrap
 * registers from {@link PermapressSeedGatewayResolution.hyperReadBaseUrl}. No side effects, so
 * the status poll can call it.
 */
export async function resolvePermapressSeedGatewayEndpoints(
  options?: ResolvePermapressSeedGatewayOptions,
): Promise<PermapressSeedGatewayResolution> {
  const gatewayFallbacks = buildFullGateway()
  const fullConfig = seedGatewayConfigFromSeedConfig(gatewayFallbacks)

  const httpReadConfig: SeedGatewayConfig = {
    ...fullConfig,
    transport: 'http-gateway',
    proxyBaseUrl: undefined,
  }
  const readPrimary = await resolveSeedGatewayEndpoints(httpReadConfig, options)

  const hyperReadBaseUrl = resolveHyperReadBaseUrl(fullConfig, options)

  const publish =
    options?.resolvePublish === false
      ? readPrimary
      : await resolvePublishEndpoints(fullConfig, readPrimary, options)

  return { readPrimary, publish, hyperReadBaseUrl }
}
