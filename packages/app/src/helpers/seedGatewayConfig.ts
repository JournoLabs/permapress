import type { SeedGatewayConfig, SeedGatewayTransportMode } from '@seedprotocol/sdk'
import { resolveProxyBaseUrl } from '@seedprotocol/arweave'
import {
  DEFAULT_GATEWAY_SIDECAR_HOST,
  DEFAULT_GATEWAY_SIDECAR_PORT,
} from '@seedprotocol/sdk'
import { isDesktopRuntime, readRuntimeEnv } from '~/platform/runtimeEnv'

const DEFAULT_PROXY_BASE_URL = '/api/seed-gateway'
/** Public HTTP fallback. Since Seed 0.7.12 it matches the SDK's `DEFAULT_ARWEAVE_HOST`. */
const HTTP_FALLBACK_ARWEAVE_HOST = 'arweave.net'

const TRANSPORT_MODES = new Set<SeedGatewayTransportMode>([
  'http-gateway',
  'hyper',
  'hybrid',
])

/**
 * Gateway transport (`SEED_GATEWAY_TRANSPORT`).
 * Default `http-gateway` so existing HTTPS behavior is unchanged when Hyper is unset.
 */
function getSeedGatewayTransportFromRuntime(): SeedGatewayTransportMode {
  const raw = readRuntimeEnv('SEED_GATEWAY_TRANSPORT')
  if (raw && TRANSPORT_MODES.has(raw as SeedGatewayTransportMode)) {
    return raw as SeedGatewayTransportMode
  }
  return 'http-gateway'
}

/** App-server proxy base for browser Path B (`createGatewayProxy` mount). */
function getSeedGatewayProxyBaseUrlFromRuntime(): string {
  return readRuntimeEnv('SEED_GATEWAY_PROXY_BASE_URL') ?? DEFAULT_PROXY_BASE_URL
}

/** Seed's hosted services. Uploads never go there: they go through our own gateway. */
function isSeedProtocolHost(url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return hostname === 'seedprotocol.io' || hostname.endsWith('.seedprotocol.io')
  } catch {
    return false
  }
}

/**
 * Upload API base: our gateway, never Seed's hosted upload API.
 * Web: the app-server proxy (`/api/seed-gateway`), which relays to the operator gateway.
 * Desktop: the local Hyper sidecar, which tunnels to the same gateway.
 * `VITE_UPLOAD_API_BASE_URL` overrides both, except with a seedprotocol.io host.
 * There is no fallback: if our gateway is down, publishing fails instead of moving.
 */
export function getUploadApiBaseUrlFromRuntime(): string {
  const explicit = readRuntimeEnv('UPLOAD_API_BASE_URL')
  if (explicit && isSeedProtocolHost(explicit)) {
    console.error(
      `[seed-gateway] Ignoring VITE_UPLOAD_API_BASE_URL=${explicit}: uploads go through our gateway, not seedprotocol.io.`,
    )
  } else if (explicit) {
    return explicit
  }
  if (isDesktopRuntime()) {
    return `http://${DEFAULT_GATEWAY_SIDECAR_HOST}:${DEFAULT_GATEWAY_SIDECAR_PORT}`
  }
  return resolveProxyBaseUrl(getSeedGatewayProxyBaseUrlFromRuntime())
}

function hostFromGatewayUrl(gateway: string): string {
  try {
    return new URL(gateway.startsWith('http') ? gateway : `https://${gateway}`).hostname
  } catch {
    return gateway.replace(/^https?:\/\//, '').split('/')[0]!
  }
}

/**
 * HTTP / hybrid fallback gateway host: `ARWEAVE_HOST`, else the host of desktop's
 * `ARWEAVE_GATEWAY`, else `arweave.net`.
 */
export function getArweaveHostFromRuntime(): string {
  const host = readRuntimeEnv('ARWEAVE_HOST')
  if (host) return host
  const gateway = readRuntimeEnv('ARWEAVE_GATEWAY')
  return gateway ? hostFromGatewayUrl(gateway) : HTTP_FALLBACK_ARWEAVE_HOST
}

type GatewayFallbacks = {
  arweaveDomain: string
  uploadApiBaseUrl: string
  gateway: SeedGatewayConfig
}

/** Top-level Seed `config` fields that pair with `gateway` (HTTP / hybrid fallbacks). */
function withFallbacks(
  gateway: SeedGatewayConfig & { arweaveDomain: string; uploadApiBaseUrl: string },
): GatewayFallbacks {
  return { arweaveDomain: gateway.arweaveDomain, uploadApiBaseUrl: gateway.uploadApiBaseUrl, gateway }
}

/**
 * Gateway block for `SeedClientGate`'s client init. No `proxyBaseUrl`, so SDK init keeps HTTP
 * reads on `ARWEAVE_HOST` instead of preferring the Hyper proxy (PermaPress handles the proxy as
 * a read fallback). Plain HTTP, because Seed's hybrid probes 127.0.0.1:1984 even without a proxy.
 */
export function buildClientInitGateway(): GatewayFallbacks {
  return withFallbacks({
    transport: 'http-gateway',
    arweaveDomain: getArweaveHostFromRuntime(),
    uploadApiBaseUrl: getUploadApiBaseUrlFromRuntime(),
  })
}

/**
 * Gateway block for bootstrap (`initPublish`) and the endpoint resolver.
 * Desktop: Path A (local sidecar at 127.0.0.1:1984). Electron main holds the operator key and
 * starts the sidecar; the renderer only probes it (`/info`).
 * Web: Path B (`proxyBaseUrl`; operator key stays on the Node proxy).
 */
export function buildFullGateway(): GatewayFallbacks {
  const transport = getSeedGatewayTransportFromRuntime()
  const arweaveDomain = getArweaveHostFromRuntime()
  const uploadApiBaseUrl = getUploadApiBaseUrlFromRuntime()

  // Desktop: the SDK's sidecar defaults (127.0.0.1:1984) are the sidecar Electron starts.
  // The packaged page is `app://permapress`, not loopback, so hybrid would skip the sidecar
  // without `probeSidecarFromBrowser` (Seed 0.7.12).
  if (isDesktopRuntime()) {
    return withFallbacks({
      transport,
      arweaveDomain,
      uploadApiBaseUrl,
      hyper: { probeSidecarFromBrowser: true },
    })
  }

  // Browser Path B — prefer app-server proxy when hybrid/hyper.
  return withFallbacks({
    transport,
    arweaveDomain,
    uploadApiBaseUrl,
    ...(transport === 'hybrid' || transport === 'hyper'
      ? { proxyBaseUrl: getSeedGatewayProxyBaseUrlFromRuntime() }
      : {}),
  })
}
