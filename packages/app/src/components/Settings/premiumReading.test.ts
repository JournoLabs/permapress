// G21-02: Settings reads a pending or failed load as its own state, not as never Premium.
// G15-11: the status line prints words, not Stripe's status names.
import { afterEach, expect, mock, test } from 'bun:test'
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

type Status = { status: string; currentPeriodEnd: number | null; cancelAtPeriodEnd: boolean }
const session = {
  billingEnabled: true,
  token: 'jwt' as string | null,
  status: null as Status | null,
  loading: false,
  error: null as string | null,
  refreshSession: async () => null,
  refreshStatus: async () => {},
  ensureSession: async () => 'jwt',
  resumeSessionOnConnect: () => {},
}
mock.module('~/billing/BillingSessionContext', () => ({ useBillingSession: () => session }))

const api = {
  supportAccess: (): Promise<unknown> => Promise.resolve(null),
  notifications: (): Promise<unknown> =>
    Promise.resolve({ address: null, preferences: { supportChanges: true, supportRequests: true } }),
}
mock.module('~/helpers/billingApi', () => ({
  fetchSupportAccess: () => api.supportAccess(),
  updateSupportAccess: async () => ({}),
  fetchNotifications: () => api.notifications(),
  updateNotifications: async () => ({}),
  createBillingCheckout: async () => '',
  createBillingPortal: async () => '',
  fetchPublishAllowance: async () => null,
}))
// NotificationsSection's Re-publish switch asks the flags, which read the API; it stays off here.
mock.module('~/helpers/features', () => ({ useFeature: () => false }))
mock.module('~/wallet', () => ({
  useWalletSession: () => ({ address: '0x0000000000000000000000000000000000000001' }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { readPremium, premiumStatusLine } = await import('~/billing/premiumReading')
const { default: PremiumSubscriptionSection } = await import('./PremiumSubscriptionSection')
const { default: NotificationsSection } = await import('./NotificationsSection')

const status = (s: string): Status => ({ status: s, currentPeriodEnd: null, cancelAtPeriodEnd: false })

let unmount: (() => void) | null = null
afterEach(() => {
  unmount?.()
  unmount = null
  session.token = 'jwt'
  session.status = null
  session.error = null
  api.supportAccess = () => Promise.resolve(null)
})

async function render(el: React.FC): Promise<string> {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  await act(async () => {
    root.render(React.createElement(MemoryRouter, null, React.createElement(el)))
  })
  unmount = () => act(() => root.unmount())
  return host.textContent ?? ''
}

const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent)

test('readPremium tells loading and failed apart from never', () => {
  expect(readPremium(null, null, null)).toBe('signed-out')
  expect(readPremium('jwt', null, null)).toBe('loading')
  expect(readPremium('jwt', null, 'Status failed (500)')).toBe('failed')
  expect(readPremium('jwt', status('none'), null)).toBe('never')
  expect(readPremium('jwt', status('trialing'), null)).toBe('premium')
  expect(readPremium('jwt', status('canceled'), null)).toBe('lapsed')
})

test('the status line prints words, not Stripe status names', () => {
  expect(premiumStatusLine('premium', status('trialing'))).toBe('Premium (trial)')
  expect(premiumStatusLine('lapsed', status('past_due'))).toBe('Payment past due')
  expect(premiumStatusLine('lapsed', status('something_new'))).toBe('Not active')
  expect(premiumStatusLine('never', status('none'))).toBe('Not subscribed')
  expect(premiumStatusLine('failed', null)).toBe('Couldn’t load')
})

test('a failed support-access load shows an error, not the checkout line', async () => {
  session.status = status('canceled')
  api.supportAccess = () => Promise.reject(new Error('Support access failed (502)'))
  const text = await render(PremiumSubscriptionSection)
  expect(text).toContain('Couldn’t load your support access settings: Support access failed (502)')
  expect(text).not.toContain('Premium includes setup help')
})

test('a 404 from support access still shows the checkout line', async () => {
  session.status = status('none')
  api.supportAccess = () => Promise.resolve(null)
  const text = await render(PremiumSubscriptionSection)
  expect(text).toContain('Premium includes setup help')
  expect(buttons()).toContain('Subscribe')
})

test('a failed billing status offers no Subscribe', async () => {
  session.error = 'Status failed (500)'
  const text = await render(PremiumSubscriptionSection)
  expect(text).toContain('Status: Couldn’t load')
  expect(buttons()).not.toContain('Subscribe')
})

test('notifications without an address wait for the billing status instead of saying never Premium', async () => {
  const loading = await render(NotificationsSection)
  expect(loading).toContain('Loading…')
  expect(loading).not.toContain('only once you have Premium')
  unmount?.()

  session.error = 'Status failed (500)'
  const failed = await render(NotificationsSection)
  expect(failed).toContain('Couldn’t load your Premium status')
  expect(failed).not.toContain('only once you have Premium')
  unmount?.()

  session.error = null
  session.status = status('none')
  const never = await render(NotificationsSection)
  expect(never).toContain('only once you have Premium')
})
