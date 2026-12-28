// The Held for a link switch (0345): drawn behind its flag, once the server knows the setting.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  HTMLButtonElement: dom.window.HTMLButtonElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})
let on = true
let feedLink: boolean | undefined = true
const wrote: unknown[] = []
const answer = () => ({
  address: 'ana@example.com',
  preferences: { supportChanges: true, supportRequests: true, ...(feedLink === undefined ? {} : { feedLink }) },
})
const features = await import('~/helpers/features')
mock.module('~/helpers/features', () => ({ ...features, useFeature: (name: string) => on && name === 'feed-link-back' }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ billingEnabled: true, token: 't', status: null, error: null }),
}))
const api = await import('~/helpers/billingApi')
mock.module('~/helpers/billingApi', () => ({
  ...api,
  fetchNotifications: async () => answer(),
  updateNotifications: async (_t: string, body: { feedLink: boolean }) => {
    wrote.push(body)
    feedLink = body.feedLink
    return answer()
  },
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: NotificationsSection } = await import('./NotificationsSection')

let root: ReturnType<typeof createRoot>
let host: HTMLElement
beforeEach(() => {
  on = true
  feedLink = true
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})
const draw = () => act(async () => root.render(<NotificationsSection />))
const last = () => [...host.querySelectorAll<HTMLElement>('[role="switch"]')].at(-1)!

test('Held for a link says what it sends, and turns off', async () => {
  await draw()
  expect(host.textContent).toContain(
    'An email when new items are held because their site doesn’t link to your PermaPress page.',
  )
  await act(async () => last().click())
  expect(wrote).toEqual([{ feedLink: false }])
  expect(last().getAttribute('aria-checked')).toBe('false')
})

test('it isn’t drawn with the flag off, or from a server that doesn’t have it', async () => {
  on = false
  await draw()
  expect(host.textContent).toContain('Support requests')
  expect(host.textContent).not.toContain('Held for a link')
  on = true
  feedLink = undefined
  act(() => root.unmount())
  root = createRoot(host)
  await draw()
  expect(host.textContent).not.toContain('Held for a link')
})
