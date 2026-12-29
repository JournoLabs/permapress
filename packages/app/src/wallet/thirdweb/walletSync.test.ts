// A wallet sync waits on lookups, so a sign-out or another wallet can overtake it. An overtaken
// sync must not register its wallet.
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import type { Wallet } from 'thirdweb/wallets'
import { createWalletSync } from './walletSync'

type Lookup = { address: string; resolve: (managed?: string) => void; reject: (err: Error) => void }

let lookups: Lookup[]
let registered: string[]
let stops: number
let walletSync: ReturnType<typeof createWalletSync>
let warn: ReturnType<typeof spyOn>

beforeEach(() => {
  lookups = []
  registered = []
  stops = 0
  warn = spyOn(console, 'warn').mockImplementation(() => {})
  walletSync = createWalletSync({
    waitUntilReady: async () => {},
    findManagedAddress: (_wallet, account) =>
      new Promise((resolve, reject) => lookups.push({ address: account.address, resolve, reject })),
    stopPublishes: () => void stops++,
    register: async ({ account, smartAddress }) => void registered.push(`${account.address}/${smartAddress}`),
  })
})
afterEach(() => warn.mockRestore())

function fakeWallet(address: string) {
  const state: { address?: string } = { address }
  const wallet = { getAccount: () => (state.address ? { address: state.address } : undefined) } as unknown as Wallet
  return { wallet, setAddress: (next?: string) => void (state.address = next) }
}

/** Starts a sync and waits until its managed address lookup is pending. */
async function start(wallet: Wallet) {
  const done = walletSync.sync(wallet, { managed: true })
  await Promise.resolve()
  await Promise.resolve()
  return { done, lookup: lookups.at(-1)! }
}

test('a connected wallet is registered with its managed account', async () => {
  const { done, lookup } = await start(fakeWallet('0xA').wallet)
  lookup.resolve('0xMA')
  await done
  expect(registered).toEqual(['0xA/0xMA'])
  expect(stops).toBe(0)
})

test('signing out during the lookup registers nothing', async () => {
  const { done, lookup } = await start(fakeWallet('0xA').wallet)
  walletSync.disconnected()
  lookup.resolve('0xMA')
  await done
  expect(registered).toEqual([])

  // The overtaken sync left no owned key behind, so the next wallet counts as a first sync.
  const next = await start(fakeWallet('0xB').wallet)
  next.lookup.resolve('0xMB')
  await next.done
  expect(registered).toEqual(['0xB/0xMB'])
  expect(stops).toBe(0)
})

test('a sync for a replaced wallet that finishes last does not replace the newer one', async () => {
  const a = await start(fakeWallet('0xA').wallet)
  const b = await start(fakeWallet('0xB').wallet)
  expect([a.lookup.address, b.lookup.address]).toEqual(['0xA', '0xB'])
  b.lookup.resolve('0xMB')
  await b.done
  a.lookup.resolve('0xMA')
  await a.done
  expect(registered).toEqual(['0xB/0xMB'])
  expect(stops).toBe(0)
})

test('signing out and in again during the lookups registers the wallet once', async () => {
  const { wallet } = fakeWallet('0xA')
  const first = await start(wallet)
  walletSync.disconnected()
  const second = await start(wallet)
  first.lookup.resolve('0xMA')
  second.lookup.resolve('0xMA')
  await Promise.all([first.done, second.done])
  expect(registered).toEqual(['0xA/0xMA'])
})

test('a wallet whose account went away or changed during the lookup is not registered', async () => {
  for (const next of [undefined, '0xC']) {
    const { wallet, setAddress } = fakeWallet('0xA')
    const { done, lookup } = await start(wallet)
    setAddress(next)
    lookup.resolve('0xMA')
    await done
  }
  expect(registered).toEqual([])
})

test('publishes stop when another wallet takes over, not when the same one syncs again', async () => {
  for (const [address, expected] of [['0xA', 0], ['0xA', 0], ['0xB', 1]] as const) {
    const { done, lookup } = await start(fakeWallet(address).wallet)
    lookup.resolve(undefined)
    await done
    expect(stops).toBe(expected)
  }
})

test('a wallet that publishes as itself is registered without a lookup', async () => {
  await walletSync.sync(fakeWallet('0xA').wallet, { managed: false })
  expect(lookups).toEqual([])
  expect(registered).toEqual(['0xA/undefined'])
})

test('a failed lookup is logged, not thrown', async () => {
  const { done, lookup } = await start(fakeWallet('0xA').wallet)
  lookup.reject(new Error('rpc down'))
  await done
  expect(registered).toEqual([])
  expect(warn).toHaveBeenCalledTimes(1)
})
