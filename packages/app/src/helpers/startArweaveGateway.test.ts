// G20-08: when the gateway resolve throws, the bootstrap still configures reads and returns
// upload endpoints once, from the same env reader as the normal path (G01-15).
import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import {
  BaseArweaveClient,
  getPreferredArweaveReadBaseUrls,
  setPreferredArweaveReadBaseUrls,
} from '@seedprotocol/sdk'

let resolveResult: (() => Promise<unknown>) | null = null

mock.module('~/helpers/resolvePermapressSeedGatewayEndpoints', () => ({
  resolvePermapressSeedGatewayEndpoints: () => resolveResult!(),
}))
// Not mocked: Bun's mock.module lasts for the whole process, and arweaveReadGateway.test.ts runs
// in this one. The read base is checked on the SDK's preferred list instead.

const { startArweaveGateway } = await import('./startArweaveGateway')

let setHost: ReturnType<typeof spyOn>
let consoleError: ReturnType<typeof spyOn>
beforeEach(() => {
  setHost = spyOn(BaseArweaveClient, 'setHost').mockImplementation(() => {})
  consoleError = spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  setHost.mockRestore()
  consoleError.mockRestore()
  setPreferredArweaveReadBaseUrls([])
  delete (globalThis as { window?: unknown }).window
})

test('a resolved gateway sets the scheme-aware host, the Hyper read base and the publish endpoints', async () => {
  resolveResult = async () => ({
    readPrimary: { arweaveProtocol: 'http', arweaveHost: '127.0.0.1:1984', arweaveGraphqlUrl: 'http://127.0.0.1:1984/graphql' },
    publish: { uploadApiBaseUrl: 'http://127.0.0.1:1984', mode: 'hybrid' },
    hyperReadBaseUrl: 'http://127.0.0.1:1984',
  })
  const endpoints = await startArweaveGateway()
  expect(setHost).toHaveBeenCalledWith('http://127.0.0.1:1984')
  expect(getPreferredArweaveReadBaseUrls()).toEqual(['http://127.0.0.1:1984'])
  expect(endpoints).toEqual({
    uploadApiBaseUrl: 'http://127.0.0.1:1984',
    arweaveGraphqlUrl: 'http://127.0.0.1:1984/graphql',
    gatewayTransport: 'hybrid',
  })
})

test('on desktop, a failed resolve falls back to the HTTP gateway its shell env names', async () => {
  resolveResult = async () => {
    throw new Error('proxy unreachable')
  }
  ;(globalThis as { window?: unknown }).window = {
    desktop: {},
    ENV: { ARWEAVE_HOST: 'gw.example.com' },
  }
  const endpoints = await startArweaveGateway()
  expect(setHost).toHaveBeenCalledTimes(1)
  expect(setHost).toHaveBeenCalledWith('https://gw.example.com')
  expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  expect(endpoints.arweaveGraphqlUrl).toBe('https://gw.example.com/graphql')
  expect(endpoints.gatewayTransport).toBe('http-gateway')
  expect(endpoints.uploadApiBaseUrl).toBe('http://127.0.0.1:1984')
})
