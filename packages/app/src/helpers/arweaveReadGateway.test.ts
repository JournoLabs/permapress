import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { getPreferredArweaveReadBaseUrls } from '@seedprotocol/sdk'
import { configureArweaveReadGateway } from '~/helpers/arweaveReadGateway'
import { resetWalletState, setWalletState } from '~/wallet/store'
import type { WalletStatus } from '~/wallet/types'

const HYPER = 'https://app.local.permapress.xyz:43844/api/seed-gateway'

const becomes = (status: WalletStatus) => setWalletState({ status, session: null })

beforeEach(resetWalletState)
afterEach(() => {
  resetWalletState()
  configureArweaveReadGateway(null)
  delete (globalThis as { window?: unknown }).window
  delete (globalThis as { localStorage?: unknown }).localStorage
})

describe('configureArweaveReadGateway', () => {
  test('hands the Hyper base to the SDK as its preferred /raw read gateway', () => {
    configureArweaveReadGateway(`${HYPER}/`)
    expect(getPreferredArweaveReadBaseUrls()).toEqual([HYPER])
  })

  test('clears the preferred list when there is no Hyper path', () => {
    configureArweaveReadGateway(HYPER)
    configureArweaveReadGateway(null)
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  })

  test('signed out, reads go to the public gateways; anyone who may be an author reads ours first', () => {
    configureArweaveReadGateway(HYPER)
    // Until the wallet provider answers, a session may still come back.
    expect(getPreferredArweaveReadBaseUrls()).toEqual([HYPER])
    becomes('signed-out')
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
    for (const status of ['connecting', 'signed-in', 'restoring'] as const) {
      becomes('signed-out')
      becomes(status)
      expect(getPreferredArweaveReadBaseUrls()).toEqual([HYPER])
    }
  })

  test('an author reloading reads ours first, though the wallet says signed out until it reconnects', () => {
    const stored = new Map([['thirdweb:active-wallet-id', 'inApp']])
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => stored.get(key) ?? null }
    configureArweaveReadGateway(HYPER)
    becomes('signed-out')
    expect(getPreferredArweaveReadBaseUrls()).toEqual([HYPER])
    becomes('signed-in')
    // Signing out removes the stored wallet first.
    stored.clear()
    becomes('signed-out')
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  })

  test('Thirdweb still keeps the active wallet under the key we read', () => {
    const entry = new URL(import.meta.resolve('thirdweb/wallets')).pathname
    const manager = entry.replace(/exports\/wallets.*$/, 'wallets/manager/index.js')
    expect(readFileSync(manager, 'utf8')).toContain('"thirdweb:active-wallet-id"')
  })

  test('already signed out when it is configured', () => {
    becomes('signed-out')
    configureArweaveReadGateway(HYPER)
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  })

  test('configured again, it follows only the latest base', () => {
    configureArweaveReadGateway(HYPER)
    configureArweaveReadGateway(null)
    becomes('signed-out')
    becomes('signed-in')
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  })

  test('desktop reads through its own sidecar, signed in or not', () => {
    ;(globalThis as { window?: unknown }).window = { desktop: {} }
    becomes('signed-out')
    configureArweaveReadGateway('http://127.0.0.1:1984')
    expect(getPreferredArweaveReadBaseUrls()).toEqual(['http://127.0.0.1:1984'])
  })
})
