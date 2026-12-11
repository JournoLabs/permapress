import type { ConnectTunnelResult } from '@seedprotocol/gateway-hyper'

/** Match @seedprotocol/arweave DEFAULT_GATEWAY_SIDECAR_* (avoid importing full SDK in Electron main). */
const DEFAULT_GATEWAY_SIDECAR_HOST = '127.0.0.1'
const DEFAULT_GATEWAY_SIDECAR_PORT = 1984

type SeedGatewayTransportMode = 'http-gateway' | 'hyper' | 'hybrid'

function trimEnv(value: string | undefined | null): string | undefined {
  const trimmed = value?.trim()
  return trimmed || undefined
}

function getTransport(): SeedGatewayTransportMode {
  const raw =
    trimEnv(process.env.SEED_GATEWAY_TRANSPORT) ??
    trimEnv(process.env.VITE_SEED_GATEWAY_TRANSPORT)
  if (raw === 'hyper' || raw === 'hybrid' || raw === 'http-gateway') {
    return raw
  }
  return 'http-gateway'
}

/** Operator key: main process only. Never expose it to the renderer (preload, IPC). */
function getHyperKey(): string | undefined {
  return trimEnv(process.env.SEED_GATEWAY_HYPER_KEY)
}

let activeTunnel: ConnectTunnelResult | null = null

/**
 * Start Gateway Hyper localhost sidecar when transport is hybrid/hyper and a key is set.
 * Call before `process.chdir(userData)` so node_modules still resolve.
 * No-op for http-gateway or missing key.
 */
export async function startGatewayHyperSidecarIfConfigured(): Promise<void> {
  const transport = getTransport()
  if (transport !== 'hybrid' && transport !== 'hyper') {
    return
  }
  const key = getHyperKey()
  if (!key) {
    console.warn(
      '[gateway-hyper] transport is %s but SEED_GATEWAY_HYPER_KEY is unset; skipping sidecar',
      transport,
    )
    return
  }
  if (activeTunnel) {
    return
  }

  const { connectTunnel } = await import('@seedprotocol/gateway-hyper')
  try {
    activeTunnel = await connectTunnel({
      key,
      host: DEFAULT_GATEWAY_SIDECAR_HOST,
      port: DEFAULT_GATEWAY_SIDECAR_PORT,
    })
    console.log(`[gateway-hyper] sidecar listening at ${activeTunnel.baseUrl}`)
  } catch (err) {
    activeTunnel = null
    if (transport === 'hyper') {
      throw err
    }
    console.warn(
      '[gateway-hyper] failed to start sidecar; hybrid will fall back to HTTPS:',
      err,
    )
  }
}

export async function stopGatewayHyperSidecar(): Promise<void> {
  if (!activeTunnel) return
  const tunnel = activeTunnel
  activeTunnel = null
  try {
    await tunnel.close()
    console.log('[gateway-hyper] sidecar stopped')
  } catch (err) {
    console.warn('[gateway-hyper] error while stopping sidecar:', err)
  }
}
