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
  IS_REACT_ACT_ENVIRONMENT: true,
})
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BILLING_ENABLED' ? '1' : undefined),
}))
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: PublishAllowanceLine } = await import('./PublishAllowanceLine')

const realFetch = globalThis.fetch
let root: ReturnType<typeof createRoot> | undefined
afterEach(async () => {
  await act(async () => root?.unmount())
  globalThis.fetch = realFetch
})

async function lineFor(answer: () => Promise<Response>): Promise<string> {
  globalThis.fetch = answer as unknown as typeof fetch
  await act(async () => root?.unmount())
  const container = document.createElement('div')
  root = createRoot(container)
  await act(async () => {
    root?.render(<PublishAllowanceLine token="jwt" />)
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return container.textContent ?? ''
}

test('says what was used and what the limit is', async () => {
  const line = await lineFor(async () =>
    Response.json({ usedBytes: 8.2 * 1024 ** 2, limitBytes: 25 * 1024 ** 2, freesAt: null }),
  )
  expect(line).toBe('You have used 8.2 MB of the 25 MB you can publish in 30 days.')
})

test('draws nothing without an allowance, or when it can’t be read', async () => {
  expect(await lineFor(async () => new Response('', { status: 404 }))).toBe('')
  expect(await lineFor(async () => new Response('', { status: 500 }))).toBe('')
  expect(await lineFor(() => Promise.reject(new TypeError('Failed to fetch')))).toBe('')
})
