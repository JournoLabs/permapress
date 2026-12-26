// The handles list belongs to the token it was read for: a late or failed read never replaces a
// good list, and another account's answer is dropped.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { HandlesList } from '~/helpers/handlesApi'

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

type Read = { token: string; resolve: (list: HandlesList) => void; reject: (err: Error) => void }
let token: string | null = 'ada'
let reads: Read[] = []
mock.module('thirdweb/react', () => ({ useActiveAccount: () => ({ address: '0xada' }) }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ token, status: null, error: null, ensureSession: async () => token }),
}))
mock.module('~/helpers/handlesApi', () => ({
  fetchHandles: (t: string) => new Promise((resolve, reject) => reads.push({ token: t, resolve, reject })),
}))
mock.module('~/hooks/useOwnedList', () => ({ useOwnedItems: () => ({ items: [], isLoading: false }) }))
mock.module('~/helpers/easSync', () => ({ useEasSyncInProgress: () => false }))
mock.module('~/hooks/useRevokedSeeds', () => ({
  useRevokedSeeds: () => new Map(),
  useSeedRevocations: () => ({ answered: true, known: new Map() }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useHandles } = await import('./useHandles')

const listOf = (handle: string) =>
  ({ handles: [{ handle, seedUid: '0x1', retiredAt: null }], included: 1, used: 1, purchaseAvailable: true }) as unknown as HandlesList
const names = () => latest.list?.handles.map((h) => h.handle) ?? null

let latest: ReturnType<typeof useHandles>
const Harness = () => {
  latest = useHandles()
  return null
}
let root: ReturnType<typeof createRoot>
const draw = () => act(async () => root.render(<Harness />))
const answer = (read: Read | undefined, list: HandlesList | Error) =>
  act(async () => (list instanceof Error ? read!.reject(list) : read!.resolve(list)))

const warn = console.warn
beforeEach(async () => {
  console.warn = () => {}
  token = 'ada'
  reads = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await draw()
})
afterEach(() => {
  act(() => root.unmount())
  console.warn = warn
})

test('a failed first read says so; a later good one clears it', async () => {
  await answer(reads[0], new Error('down'))
  expect(names()).toBeNull()
  expect(latest.error).toBe('Couldn’t load your handles. Reload to try again.')
  await act(async () => void latest.refresh())
  await answer(reads[1], listOf('ada'))
  expect(names()).toEqual(['ada'])
  expect(latest.error).toBeNull()
})

test('a failed refresh keeps the list and shows no error, and resolves null', async () => {
  await answer(reads[0], listOf('ada'))
  let result: unknown = 'unset'
  await act(async () => void latest.refresh().then((r) => (result = r)))
  await answer(reads[1], new Error('down'))
  expect(result).toBeNull()
  expect(names()).toEqual(['ada'])
  expect(latest.error).toBeNull()
})

test('a late answer for another account is dropped', async () => {
  token = 'bea'
  await draw()
  expect(reads.map((r) => r.token)).toEqual(['ada', 'bea'])
  await answer(reads[1], listOf('bea'))
  await answer(reads[0], listOf('ada'))
  expect(names()).toEqual(['bea'])
})

test('a late answer that comes before the new account’s is not shown either', async () => {
  token = 'bea'
  await draw()
  await answer(reads[0], listOf('ada'))
  expect(names()).toBeNull()
  expect(latest.error).toBeNull()
})

test('the old list goes at once when the account changes', async () => {
  await answer(reads[0], listOf('ada'))
  token = 'bea'
  await draw()
  expect(names()).toBeNull()
})

test('an earlier read answering last does not undo a later one', async () => {
  await act(async () => void latest.refresh())
  await answer(reads[1], listOf('claimed'))
  await answer(reads[0], listOf('before'))
  expect(names()).toEqual(['claimed'])
})

test('refresh reads with the token it is given, and keeps that list once the token is current', async () => {
  await act(async () => void latest.refresh('fresh'))
  expect(reads[1]!.token).toBe('fresh')
  token = 'fresh'
  await draw()
  await answer(reads[1], listOf('mine'))
  expect(names()).toEqual(['mine'])
})
