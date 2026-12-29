// PP-0263: the keys to remove, and what a removal did, belong to the token they were read for.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { KeyToRemove } from '~/helpers/autoPublishApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})
type Read = { token: string; resolve: (keys: KeyToRemove[]) => void }
let token: string | null = 'ada'
let reads: Read[] = []
let finishRemoval: (outcome: unknown) => void = () => {}
mock.module('~/wallet', () => ({ useWalletSession: () => ({ address: '0xada' }) }))
mock.module('~/wallet/seedAccount', () => ({
  connectedManagedAddress: async () => null,
  loadRevokeSdk: async () => ({}),
}))
mock.module('~/billing/BillingSessionContext', () => ({ useBillingSession: () => ({ token }) }))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: false }) }))
mock.module('~/helpers/features', () => ({ useFeature: () => true }))
mock.module('~/helpers/autoPublishApi', () => ({
  fetchKeysToRemove: (t: string) => new Promise((resolve) => reads.push({ token: t, resolve })),
  checkKeyToRemove: async () => ({ closed: true }),
}))
mock.module('~/helpers/keyRemoval', () => ({
  revokeFor: async () => {},
  removeKeys: () => new Promise((resolve) => (finishRemoval = resolve)),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useKeysToRemove } = await import('./useKeysToRemove')

const key = (id: number) => [{ id }] as unknown as KeyToRemove[]
let latest: ReturnType<typeof useKeysToRemove>
const Harness = () => {
  latest = useKeysToRemove()
  return null
}
const ids = () => latest.keys.map((k) => k.id)
let root: ReturnType<typeof createRoot>
const draw = () => act(async () => root.render(<Harness />))
beforeEach(async () => {
  token = 'ada'
  reads = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await draw()
})
afterEach(() => act(() => root.unmount()))

test('a late answer for the last wallet isn’t shown for the next', async () => {
  token = 'bea'
  await draw()
  await act(async () => reads[0]!.resolve(key(1)))
  expect(ids()).toEqual([])
  await act(async () => reads[1]!.resolve(key(2)))
  expect(ids()).toEqual([2])
})

test('answering last, it doesn’t replace the next wallet’s, nor show after signing out', async () => {
  token = 'bea'
  await draw()
  await act(async () => reads[1]!.resolve(key(2)))
  await act(async () => reads[0]!.resolve(key(1)))
  expect(ids()).toEqual([2])
  token = null
  await draw()
  expect(ids()).toEqual([])
})

test('a removal that ends after a switch says nothing to the next wallet', async () => {
  await act(async () => reads[0]!.resolve(key(1)))
  await act(async () => void latest.remove())
  token = 'bea'
  await draw()
  await act(async () => finishRemoval({ removed: 1 }))
  expect(latest.outcome).toBeNull()
  expect(latest.busy).toBe(false)
})

test('a removal’s outcome shows, and the keys are read again', async () => {
  await act(async () => reads[0]!.resolve(key(1)))
  await act(async () => void latest.remove())
  await act(async () => finishRemoval({ removed: 1 }))
  await act(async () => reads[1]!.resolve([]))
  expect(latest.outcome).toEqual({ removed: 1 } as never)
  expect(ids()).toEqual([])
})
