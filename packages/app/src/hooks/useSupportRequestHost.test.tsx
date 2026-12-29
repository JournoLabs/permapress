// The host of the open support request (0261). PP-0263: a request belongs to the token it was read
// for, so one wallet's is never shown, opened or marked seen for the next.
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
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
})
type Read = { token: string; resolve: (r: SupportRequest | null) => void; reject: (err: Error) => void }
let wallet: string | null = 'ada'
let reads: Read[] = []
let seen: string[] = []
let hold: string | null = null
/** Added to each test's ids: the store remembers opened ids for the whole load, so tests can't share them. */
let base = 0
mock.module('~/wallet', () => ({ useWalletSession: () => (wallet ? { address: wallet } : null) }))
mock.module('durable-runs/react', () => ({ useRuns: () => [] }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ billingEnabled: true, token: wallet && `${wallet}-jwt`, sessionAddress: wallet }),
}))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: false }) }))
mock.module('~/helpers/gettingStarted', () => ({ useStartStore: () => ({ modalOpen: false }) }))
mock.module('~/hooks/useRunHold', () => ({ useSignOutHold: () => hold }))
mock.module('~/services/runs/appRuns', () => ({ runs: {} }))
mock.module('~/services/supportRequest/supportRequestRun', () => ({ SUPPORT_REQUEST_KIND: 'support-request' }))
mock.module('~/helpers/supportRequestApi', () => ({
  fetchSupportRequest: (token: string) =>
    new Promise((resolve, reject) => reads.push({ token, resolve, reject })),
  markSupportRequestSeen: async (token: string, id: number) => void seen.push(`${token}:${id - base}`),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { useSupportRequestHost } = await import('./useSupportRequestHost')
const { supportRequestStore, useSupportRequestState } = await import('~/helpers/supportRequestStore')

const request = (id: number, seenAt: string | null = null) =>
  ({ id: base + id, createdAt: '', seenAt, actions: [] }) as SupportRequest
let state: ReturnType<typeof useSupportRequestState>
const Harness = () => {
  useSupportRequestHost()
  state = useSupportRequestState()
  return null
}
const warn = console.warn
let root: ReturnType<typeof createRoot>
let path = '/posts'
const draw = () =>
  act(async () =>
    root.render(
      <MemoryRouter key={path} initialEntries={[path]}>
        <Harness />
      </MemoryRouter>,
    ),
  )
const focus = () => act(async () => void window.dispatchEvent(new dom.window.Event('focus')))
beforeEach(() => {
  console.warn = () => {}
  localStorage.clear()
  wallet = 'ada'
  path = '/posts'
  reads = []
  seen = []
  hold = null
  base += 100
  supportRequestStore.close()
  supportRequestStore.startReading(null)
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: dom.window.localStorage })
  console.warn = warn
})

test('a request opens by itself once, and is marked seen', async () => {
  await draw()
  await act(async () => reads[0]!.resolve(request(1)))
  expect(state.modalOpen).toBe(true)
  expect(seen).toEqual(['ada-jwt:1'])
  await act(async () => supportRequestStore.close())
  await focus()
  await act(async () => reads[1]!.resolve(request(1, 'then')))
  expect(state.modalOpen).toBe(false)
  expect(seen).toHaveLength(1)
})

test('a late answer for the last wallet is dropped', async () => {
  await draw()
  wallet = 'bea'
  await draw()
  await act(async () => reads[0]!.resolve(request(1)))
  expect(state.request).toBeUndefined()
  expect(state.modalOpen).toBe(false)
  await act(async () => reads[1]!.resolve(null))
  expect(state.request).toBeNull()
})

test('a request held back over an editor isn’t opened or marked seen for the next wallet', async () => {
  path = '/posts/new'
  await draw()
  await act(async () => reads[0]!.resolve(request(1)))
  expect(state.modalOpen).toBe(false)
  path = '/posts'
  wallet = 'bea'
  await draw()
  expect(state).toMatchObject({ request: undefined, modalOpen: false })
  expect(seen).toEqual([])
})

test('after signing out there is no answer, not “no request”', async () => {
  path = '/posts/new'
  await draw()
  await act(async () => reads[0]!.resolve(request(1)))
  wallet = null
  await draw()
  expect(state.request).toBeUndefined()
})

test('one opened from the sidebar over an editor is marked seen and doesn’t open itself again', async () => {
  path = '/posts/new'
  await draw()
  await act(async () => reads[0]!.resolve(request(1)))
  await act(async () => supportRequestStore.open())
  expect(seen).toEqual(['ada-jwt:1'])
  await act(async () => supportRequestStore.close())
  path = '/posts'
  await draw()
  await act(async () => reads[1]!.resolve(request(1, 'then')))
  expect(state.modalOpen).toBe(false)
})

/** Two ways a browser refuses: storage is full, so only writes throw, or it's blocked, so reaching it does. */
const refusals: Record<string, PropertyDescriptor> = {
  'a write to storage throws': {
    value: {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    },
  },
  'reaching storage throws': {
    get: () => {
      throw new DOMException('blocked', 'SecurityError')
    },
  },
}
for (const [how, descriptor] of Object.entries(refusals)) {
  const refuse = () => Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...descriptor })

  test(`when ${how}, a request still opens by itself, and stays closed once closed`, async () => {
    refuse()
    await draw()
    await act(async () => reads[0]!.resolve(request(1)))
    expect(state.modalOpen).toBe(true)
    await act(async () => supportRequestStore.close())
    expect({ modalOpen: state.modalOpen, seen }).toEqual({ modalOpen: false, seen: ['ada-jwt:1'] })
  })

  test(`when ${how}, one hidden during its press stays hidden when the press ends`, async () => {
    refuse()
    await draw()
    await act(async () => reads[0]!.resolve(request(1)))
    hold = 'A support request is running'
    await draw()
    await act(async () => supportRequestStore.close())
    expect(state.modalOpen).toBe(false)
    hold = null
    await draw()
    expect(state.modalOpen).toBe(false)
  })

  test(`when ${how}, a switch to another wallet opens its request, and switching back reopens nothing`, async () => {
    refuse()
    await draw()
    await act(async () => reads[0]!.resolve(request(1)))
    await act(async () => supportRequestStore.close())
    wallet = 'bea'
    await draw()
    await act(async () => reads[1]!.resolve(request(2)))
    expect(state.modalOpen).toBe(true)
    await act(async () => supportRequestStore.close())
    wallet = 'ada'
    await draw()
    await act(async () => reads[2]!.resolve(request(1, 'then')))
    expect(state.modalOpen).toBe(false)
    expect(seen).toEqual(['ada-jwt:1', 'bea-jwt:2'])
  })
}
