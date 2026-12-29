// PP-0259: an invite code works once, so only a refusal may delete the token it gave. A check that
// got no answer keeps the token, says so at the gate, and can be tried again.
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
const KEY = 'permapress_beta_jwt'
const stored = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  },
})
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BETA_GATE_ENABLED' ? '1' : undefined),
}))
mock.module('~/components/LoadingScreen', () => ({ default: () => <p>loading screen</p> }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes } = await import('react-router')
const { BetaAccessProvider } = await import('./BetaAccessContext')
const { default: BetaAccessLayout } = await import('~/components/Beta/BetaAccessLayout')

type Answer = () => Promise<Response>
const json = (status: number, body: unknown): Answer => async () => Response.json(body, { status })
const unlocked = json(200, { unlocked: true })
const offline: Answer = async () => {
  throw new TypeError('Failed to fetch')
}
let answers: Answer[] = []
let asked: string[] = []
const realFetch = globalThis.fetch

let root: ReturnType<typeof createRoot>
let host: HTMLElement
const text = () => host.textContent ?? ''
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)
async function open(path = '/posts') {
  await act(async () =>
    root.render(
      <BetaAccessProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<BetaAccessLayout />}>
              <Route path="*" element={<p>the app</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </BetaAccessProvider>,
    ),
  )
  await act(async () => {})
}

beforeEach(() => {
  stored.clear()
  stored.set(KEY, 'beta-token')
  answers = []
  asked = []
  globalThis.fetch = (async (url: string) => {
    asked.push(url)
    return answers.shift()!()
  }) as unknown as typeof fetch
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  globalThis.fetch = realFetch
})

for (const [name, answer] of [
  ['a 503', json(503, { error: 'down' })],
  ['a proxy’s 502 page', async () => new Response('<html>Bad gateway</html>', { status: 502 })],
  ['no connection', offline],
] as [string, Answer][]) {
  test(`${name} keeps the token, stays outside the app and says the check didn’t finish`, async () => {
    answers = [answer]
    await open()
    expect(stored.get(KEY)).toBe('beta-token')
    expect(text()).toContain('Couldn’t check your invite')
    expect(text()).not.toContain('the app')
    expect(host.querySelector('#beta-invite-code')).toBeNull()
  })
}

test('Try again checks the same token, and a good answer opens the app', async () => {
  let release = () => {}
  answers = [offline, () => new Promise((resolve) => (release = () => void unlocked().then(resolve)))]
  await open()
  await act(async () => button('Try again')!.click())
  // The gate stays while it asks: loading never replaces what's there (0164).
  expect(button('Checking…')!.disabled).toBe(true)
  await act(async () => release())
  await act(async () => {})
  expect(text()).toBe('the app')
  expect(stored.get(KEY)).toBe('beta-token')
})

test('Try again that is refused asks for a code', async () => {
  answers = [offline, json(401, { error: 'Invalid token' })]
  await open()
  await act(async () => button('Try again')!.click())
  await act(async () => {})
  expect(stored.has(KEY)).toBe(false)
  expect(host.querySelector('#beta-invite-code')).not.toBeNull()
})

for (const [name, answer] of [
  ['a 401', json(401, { error: 'Invalid token' })],
  ['an answer that isn’t unlocked', json(200, { unlocked: false })],
] as [string, Answer][]) {
  test(`${name} deletes the token and asks for a code`, async () => {
    answers = [answer]
    await open()
    expect(stored.has(KEY)).toBe(false)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Invite session is no longer valid.')
    expect(host.querySelector('#beta-invite-code')).not.toBeNull()
  })
}

test('an invite link isn’t redeemed while a kept token is unchecked', async () => {
  answers = [offline]
  await open('/posts?invite=NEW-CODE')
  expect(asked).toEqual(['/api/beta/status'])
  expect(text()).toContain('Couldn’t check your invite')
})
