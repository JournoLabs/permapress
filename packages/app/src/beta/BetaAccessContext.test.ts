// PP-0179: a code the server accepted unlocks the app for the session even when the browser won't
// store the token.
import { expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
Object.assign(globalThis, {
  localStorage: {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
    removeItem: () => {},
  },
})

mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BETA_GATE_ENABLED' ? '1' : undefined),
}))
mock.module('~/helpers/permapressApi', () => ({
  ApiError: class ApiError extends Error {},
  apiFetch: async () => ({ token: 'beta-token' }),
}))

const { createRoot } = await import('react-dom/client')
const { BetaAccessProvider, useBetaAccess } = await import('./BetaAccessContext')

test('a good code unlocks when the token cannot be stored', async () => {
  let access: ReturnType<typeof useBetaAccess> | undefined
  const Harness = () => {
    access = useBetaAccess()
    return null
  }
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(React.createElement(BetaAccessProvider, null, React.createElement(Harness))))
  expect(access!.unlocked).toBe(false)

  let accepted: boolean | undefined
  await act(async () => {
    accepted = await access!.redeem('GOOD-CODE')
  })
  expect(accepted).toBe(true)
  expect(access!.unlocked).toBe(true)
  expect(access!.error).toBeNull()
  act(() => root.unmount())
})
