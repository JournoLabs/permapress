// PP-0259: only a refusal ends a support session. A first load that got no answer says so, and a
// reload recovers it.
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
  IS_REACT_ACT_ENVIRONMENT: true,
})
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 3600
const token = `${b64({ alg: 'HS256' })}.${b64({ typ: 'support', sub: 'staff:3', act_for: '0xa1', exp })}.sig`
Object.assign(globalThis, {
  sessionStorage: { getItem: () => token, setItem: () => {}, removeItem: () => {} },
})
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BILLING_ENABLED' ? '1' : undefined),
}))
mock.module('~/helpers/supportOwnerRecords', () => ({
  readOwnerRecords: async () => ({ publications: [], identities: [] }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { SupportSessionProvider, useSupportSession } = await import('./SupportSessionContext')

let latest: ReturnType<typeof useSupportSession>
const Harness = () => {
  latest = useSupportSession()
  return null
}
const realFetch = globalThis.fetch
let root: ReturnType<typeof createRoot>
async function load(answer: () => Promise<Response>) {
  globalThis.fetch = answer as unknown as typeof fetch
  await act(async () =>
    root.render(
      <SupportSessionProvider>
        <Harness />
      </SupportSessionProvider>,
    ),
  )
  await act(async () => {})
}
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  globalThis.fetch = realFetch
})

test('a 503 is a load that failed, not an ended session', async () => {
  await load(async () => Response.json({ error: 'down' }, { status: 503 }))
  expect(latest).toMatchObject({ active: true, session: null, refusal: null, loadFailed: true })
})

test('so is no connection', async () => {
  await load(async () => {
    throw new TypeError('Failed to fetch')
  })
  expect(latest).toMatchObject({ refusal: null, loadFailed: true })
})

test('any 401 ends the session, whatever its words', async () => {
  await load(async () => Response.json({ error: 'Token expired' }, { status: 401 }))
  expect(latest).toMatchObject({ refusal: 'ended', loadFailed: false })
})

test('support access turned off is its own refusal', async () => {
  await load(async () => Response.json({ error: 'support_access_off' }, { status: 403 }))
  expect(latest).toMatchObject({ refusal: 'access_off', loadFailed: false })
})
