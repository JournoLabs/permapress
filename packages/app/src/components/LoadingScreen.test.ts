// G09-07: a storage lock held by another tab, or a page served without isolation headers, gets its
// own explanation and no Start fresh, which would delete unpublished drafts and not help. Start
// fresh runs in-page: this screen shows its progress, what it left behind, and a tab it stopped.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

mock.module('@seedprotocol/sdk', () => ({ checkBrowserSupport: () => ({ missing: [] }) }))
let startFreshState: { phase: string; failed?: string[] } = { phase: 'idle' }
mock.module('~/helpers/startFresh', () => ({
  startFresh: async () => {},
  useStartFresh: () => startFreshState,
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: LoadingScreen } = await import('./LoadingScreen')
const { requireDevSettings } = await import('~/helpers/devSettings')

let root: ReturnType<typeof createRoot> | null = null
async function render(error: Error | null, stoppedByReset = false) {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(React.createElement(LoadingScreen, { error, stoppedByReset })))
  return host.textContent ?? ''
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  startFreshState = { phase: 'idle' }
})

const coded = (code: string, wrap = false) => {
  const inner = Object.assign(new Error(code), { code })
  return wrap ? new Error('client init failed', { cause: inner }) : inner
}

test('a lock held by another tab says to close it, without Start fresh', async () => {
  const text = await render(coded('OPFS_LOCKED', true))
  expect(text).toContain('PermaPress is open in another tab')
  expect(text).not.toContain('Start fresh')
})

test('missing isolation headers are named as a hosting fault, without Start fresh', async () => {
  const text = await render(coded('DB_NOT_PERSISTENT'))
  expect(text).toContain('The fault is ours')
  expect(text).not.toContain('Start fresh')
})

test('a dev server without a client ID names the setting, without Start fresh', async () => {
  let error: Error | null = null
  try {
    requireDevSettings({ VITE_THIRDWEB_CLIENT_ID: ' ' })
  } catch (err) {
    error = err as Error
  }
  const text = await render(error)
  expect(text).toContain('VITE_THIRDWEB_CLIENT_ID isn’t set')
  expect(text).toContain('.env')
  expect(text).not.toContain('Something in this browser')
  expect(text).not.toContain('Start fresh')
})

test('a client ID passes the dev settings check', () => {
  expect(() => requireDevSettings({ VITE_THIRDWEB_CLIENT_ID: 'abc' })).not.toThrow()
})

test('any other startup error still offers Start fresh', async () => {
  const text = await render(new Error('boom'))
  expect(text).toContain('Couldn’t open your workspace')
  expect(text).toContain('Start fresh')
})

test('while Start fresh deletes, the screen says so', async () => {
  startFreshState = { phase: 'deleting' }
  const text = await render(null)
  expect(text).toContain('Deleting PermaPress’s data in this browser')
})

test('a Start fresh that left data behind lists it and offers Start fresh again', async () => {
  startFreshState = { phase: 'incomplete', failed: ['.seed/db/seed.db: NoModificationAllowedError'] }
  const text = await render(null)
  expect(text).toContain('Couldn’t delete all of PermaPress’s data')
  expect(text).toContain('Close other PermaPress tabs')
  expect(text).toContain('.seed/db/seed.db')
  expect(text).toContain('Start fresh')
})

test('a tab stopped by Start fresh in another tab says so, without Start fresh', async () => {
  const text = await render(null, true)
  expect(text).toContain('PermaPress started fresh in another tab')
  expect(text).toContain('Reload')
  expect(text).not.toContain('Start fresh')
})

test('the tab that ran Start fresh shows the spinner while its client starts again', async () => {
  startFreshState = { phase: 'restarting' }
  const text = await render(null, true)
  expect(text).toContain('Initializing workspace')
})
