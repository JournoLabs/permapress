// The Site step's pages to link to: handles come from the session there is, never from a prompt.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const ADA = `0x${'ab'.repeat(32)}`
let token: string | null = null
let handlesOn = true
let prompts = 0
let ensureSession = async () => token
const asked: string[] = []

mock.module('thirdweb/react', () => ({ useActiveAccount: () => ({ address: '0xada' }) }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ token, status: null, error: null, ensureSession }),
}))
mock.module('~/helpers/features', () => ({ useFeature: () => handlesOn, featureOn: () => handlesOn }))
mock.module('~/helpers/handlesApi', () => ({
  fetchHandles: async (t: string) => {
    asked.push(t)
    return { handles: [{ handle: 'ada', seedUid: ADA, retiredAt: null }], included: 1, used: 1, purchaseAvailable: false }
  },
}))
mock.module('~/hooks/useOwnedList', () => ({ useOwnedItems: () => ({ items: [], isLoading: false }) }))
mock.module('~/hooks/useRevokedSeeds', () => ({
  useRevokedSeeds: () => new Map(),
  useSeedRevocations: () => ({ answered: true, known: new Map() }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: LinkablePages } = await import('./LinkablePages')

const identities = {
  rows: [{ seedUid: ADA, name: 'Ada' }],
  owned: [{ seedUid: ADA, name: 'Ada' }],
} as unknown as React.ComponentProps<typeof LinkablePages>['identities']

let root: ReturnType<typeof createRoot>
let host: HTMLElement
const draw = () =>
  act(async () => root.render(<LinkablePages identities={identities} publicationName="Field Notes" />))
/** The account changed: no token, and a new ensureSession, as BillingSessionProvider gives. */
const signIn = (next: string | null) => {
  token = next
  ensureSession = async () => {
    if (!token) prompts += 1
    return token
  }
}

beforeEach(() => {
  prompts = 0
  asked.length = 0
  handlesOn = true
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

test('an account switch asks the wallet for nothing, and the handle returns with the session', async () => {
  signIn('ada-token')
  await draw()
  expect(host.textContent).toContain('/@ada')

  signIn(null)
  await draw()
  expect(prompts).toBe(0)
  expect(host.textContent).not.toContain('/@ada')
  expect(host.textContent).toContain('Ada')

  signIn('bea-token')
  await draw()
  expect(host.textContent).toContain('/@ada')
  expect(asked).toEqual(['ada-token', 'bea-token'])
})

test('with the handles flag off it reads no handles', async () => {
  handlesOn = false
  signIn('ada-token')
  await draw()
  expect(asked).toEqual([])
  expect(host.textContent).toContain('Ada')
})
