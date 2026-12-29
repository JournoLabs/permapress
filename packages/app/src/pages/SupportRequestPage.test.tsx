// PP-0262: the support-request email's link (0261), with the real host and store. A request opens
// over Posts and is marked seen; with none, or a read that failed, the page stays and says so.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { SupportRequest } from '~/helpers/supportRequestApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
})
type Read = { resolve: (r: SupportRequest | null) => void; reject: (err: Error) => void }
let wallet = 'ada'
let support = false
let reads: Read[] = []
let seen: string[] = []
mock.module('~/wallet', () => ({ useWalletSession: () => ({ address: wallet }), signIn: async () => {} }))
mock.module('durable-runs/react', () => ({ useRuns: () => [] }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({
    billingEnabled: true,
    token: `${wallet}-jwt`,
    sessionAddress: wallet,
    loading: false,
    ensureSession: async () => null,
  }),
}))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: support }) }))
mock.module('~/helpers/gettingStarted', () => ({ useStartStore: () => ({ modalOpen: false }) }))
mock.module('~/hooks/useRunHold', () => ({ useSignOutHold: () => null }))
mock.module('~/services/runs/appRuns', () => ({ runs: {} }))
mock.module('~/services/supportRequest/supportRequestRun', () => ({ SUPPORT_REQUEST_KIND: 'support-request' }))
mock.module('~/helpers/supportRequestApi', () => ({
  fetchSupportRequest: () => new Promise((resolve, reject) => reads.push({ resolve, reject })),
  markSupportRequestSeen: async (token: string, id: number) => void seen.push(`${token}:${id}`),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes, useNavigate } = await import('react-router')
const { useSupportRequestHost } = await import('~/hooks/useSupportRequestHost')
const { supportRequestStore, useSupportRequestState } = await import('~/helpers/supportRequestStore')
const { default: SupportRequestPage } = await import('./SupportRequestPage')

const request = (id: number, seenAt: string | null = null) =>
  ({ id, createdAt: '', seenAt, actions: [] }) as SupportRequest
let go: ReturnType<typeof useNavigate>
let modalOpen = false
const App = () => {
  useSupportRequestHost()
  go = useNavigate()
  modalOpen = useSupportRequestState().modalOpen
  return (
    <Routes>
      <Route path="/support-request" element={<SupportRequestPage />} />
      <Route path="*" element={<p>posts</p>} />
    </Routes>
  )
}
const warn = console.warn
let root: ReturnType<typeof createRoot>
let host: HTMLElement
const said = () => host.textContent ?? ''
const draw = () =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={['/support-request']}>
        <App />
      </MemoryRouter>,
    ),
  )
const focus = () => act(async () => void window.dispatchEvent(new dom.window.Event('focus')))
beforeEach(() => {
  console.warn = () => {}
  localStorage.clear()
  wallet = 'ada'
  support = false
  reads = []
  seen = []
  supportRequestStore.close()
  supportRequestStore.startReading(null)
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  console.warn = warn
})

test('a request opens over Posts and is marked seen, though it opened here before', async () => {
  supportRequestStore.markOpenedHere(1)
  await draw()
  expect(said()).toContain('Opening…')
  await act(async () => reads[0]!.resolve(request(1)))
  expect(said()).toBe('posts')
  expect(modalOpen).toBe(true)
  expect(seen).toEqual(['ada-jwt:1'])
})

test('with none open, the page stays and says so', async () => {
  await draw()
  await act(async () => reads[0]!.resolve(null))
  expect(said()).toContain('Nothing is waiting on you.')
  expect(modalOpen).toBe(false)
})

test('following the link leaves nothing behind that opens a later request over an editor', async () => {
  await draw()
  await act(async () => reads[0]!.resolve(null))
  await act(async () => void go('/posts/new'))
  await focus()
  await act(async () => reads[1]!.resolve(request(2)))
  expect(modalOpen).toBe(false)
  expect(seen).toEqual([])
})

test('a failed read says so, and a later one that answers takes over', async () => {
  await draw()
  await act(async () => reads[0]!.reject(new Error('down')))
  expect(said()).toContain('Couldn’t check for a request. Reload to try again.')
  await focus()
  await act(async () => reads[1]!.resolve(request(1)))
  expect(said()).toBe('posts')
  expect(modalOpen).toBe(true)
})

test('a failed re-read keeps the answer already there', async () => {
  await draw()
  await act(async () => reads[0]!.resolve(null))
  await focus()
  await act(async () => reads[1]!.reject(new Error('down')))
  expect(said()).toContain('Nothing is waiting on you.')
})

test('another wallet’s answer isn’t this one’s', async () => {
  await draw()
  await act(async () => reads[0]!.resolve(null))
  wallet = 'bea'
  await draw()
  expect(said()).not.toContain('Nothing is waiting on you.')
  await act(async () => reads[1]!.resolve(request(3)))
  expect(seen).toEqual(['bea-jwt:3'])
})

test('support mode, which never reads a request, goes to Posts', async () => {
  support = true
  await draw()
  expect(said()).toBe('posts')
  expect(reads).toEqual([])
})
