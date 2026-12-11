#!/usr/bin/env node
/**
 * Web / Vite-only Path A fallback: start Gateway Hyper localhost sidecar (Node 20+, not Bun).
 *
 * Prefer Path B for the browser SPA via permapress-api Compose (`just up` → Traefik
 * `/api/seed-gateway`).
 *
 *   SEED_GATEWAY_HYPER_KEY=<z32> node scripts/seed-gateway-tunnel-connect.mjs
 *   # optional: SEED_GATEWAY_SIDECAR_PORT=1984
 *
 * Desktop starts this via Electron main when transport is hybrid/hyper — this script
 * is for local tooling where Holepunch cannot run in the renderer.
 */
import { connectTunnel } from '@seedprotocol/gateway-hyper'

const key = (process.env.SEED_GATEWAY_HYPER_KEY || process.env.VITE_SEED_GATEWAY_HYPER_KEY || '').trim()
if (!key) {
  console.error('Set SEED_GATEWAY_HYPER_KEY (operator z32) before connecting.')
  process.exit(1)
}

const host = (process.env.SEED_GATEWAY_SIDECAR_HOST || '127.0.0.1').trim()
const port = Number(process.env.SEED_GATEWAY_SIDECAR_PORT || 1984)

const tunnel = await connectTunnel({ key, host, port })
console.log(`Gateway Hyper sidecar at ${tunnel.baseUrl}`)
console.log('Leave this process running while Permapress is open. Ctrl+C to stop.')

const shutdown = async () => {
  await tunnel.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
