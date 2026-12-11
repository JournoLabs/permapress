// PP-0045: where an author's bytes go. Uploads never go to seedprotocol.io; desktop uploads
// through the local sidecar, web through the app-server proxy. Client init gets no proxy.
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import { DEFAULT_GATEWAY_SIDECAR_HOST, DEFAULT_GATEWAY_SIDECAR_PORT } from '@seedprotocol/sdk'
import { buildClientInitGateway, buildFullGateway, getUploadApiBaseUrlFromRuntime } from './seedGatewayConfig'

const SIDECAR = `http://${DEFAULT_GATEWAY_SIDECAR_HOST}:${DEFAULT_GATEWAY_SIDECAR_PORT}`
const ORIGIN = 'https://app.example.com'

function runAsWeb(env: Record<string, string> = {}) {
  ;(globalThis as { window?: unknown }).window = { ENV: env, location: { origin: ORIGIN } }
}
function runAsDesktop(env: Record<string, string> = {}) {
  ;(globalThis as { window?: unknown }).window = { desktop: {}, ENV: env, location: { origin: 'app://permapress' } }
}

let consoleError: ReturnType<typeof spyOn>
beforeEach(() => {
  consoleError = spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  consoleError.mockRestore()
  delete (globalThis as { window?: unknown }).window
})

test('a seedprotocol.io upload override is ignored on web', () => {
  runAsWeb({ UPLOAD_API_BASE_URL: 'https://upload.seedprotocol.io' })
  expect(getUploadApiBaseUrlFromRuntime()).toBe(`${ORIGIN}/api/seed-gateway`)
  expect(consoleError).toHaveBeenCalledTimes(1)
})

test('a seedprotocol.io upload override is ignored on desktop', () => {
  runAsDesktop({ UPLOAD_API_BASE_URL: 'https://seedprotocol.io/api' })
  expect(getUploadApiBaseUrlFromRuntime()).toBe(SIDECAR)
})

test('a host that only ends in seedprotocol.io is still an override', () => {
  runAsWeb({ UPLOAD_API_BASE_URL: 'https://notseedprotocol.io' })
  expect(getUploadApiBaseUrlFromRuntime()).toBe('https://notseedprotocol.io')
})

test('any other upload override wins', () => {
  runAsDesktop({ UPLOAD_API_BASE_URL: 'https://gw.example.com' })
  expect(getUploadApiBaseUrlFromRuntime()).toBe('https://gw.example.com')
})

test('desktop uploads through the sidecar and probes it from the page', () => {
  runAsDesktop({ SEED_GATEWAY_TRANSPORT: 'hybrid' })
  const { uploadApiBaseUrl, gateway } = buildFullGateway()
  expect(uploadApiBaseUrl).toBe(SIDECAR)
  expect(gateway).toMatchObject({ transport: 'hybrid', uploadApiBaseUrl: SIDECAR })
  expect(gateway.hyper).toEqual({ probeSidecarFromBrowser: true })
  expect(gateway.proxyBaseUrl).toBeUndefined()
})

test('web uploads through the proxy and names it for hybrid reads', () => {
  runAsWeb({ SEED_GATEWAY_TRANSPORT: 'hybrid' })
  const { uploadApiBaseUrl, gateway } = buildFullGateway()
  expect(uploadApiBaseUrl).toBe(`${ORIGIN}/api/seed-gateway`)
  expect(gateway).toMatchObject({ transport: 'hybrid', proxyBaseUrl: '/api/seed-gateway' })
})

test('web on plain HTTP names no proxy for reads', () => {
  runAsWeb()
  const { gateway } = buildFullGateway()
  expect(gateway.transport).toBe('http-gateway')
  expect(gateway.proxyBaseUrl).toBeUndefined()
})

test('client init reads over plain HTTP with no proxy, and still uploads through ours', () => {
  runAsWeb({ SEED_GATEWAY_TRANSPORT: 'hybrid', ARWEAVE_HOST: 'gw.example.com' })
  const init = buildClientInitGateway()
  expect(init.gateway).toEqual({
    transport: 'http-gateway',
    arweaveDomain: 'gw.example.com',
    uploadApiBaseUrl: `${ORIGIN}/api/seed-gateway`,
  })
  expect(init.arweaveDomain).toBe('gw.example.com')
  expect(init.uploadApiBaseUrl).toBe(`${ORIGIN}/api/seed-gateway`)
})
