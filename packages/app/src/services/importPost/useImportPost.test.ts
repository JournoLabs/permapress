// G06-02: after a failed Bring-in, useImportPost reports the failure, clears isLoading and accepts
// the next submit. fetchText throws, as it does on deployed web where /api/fetch-text 404s.
import { expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import path from 'node:path'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true })

const SRC = path.resolve(import.meta.dir, '../..')
let fetchCalls = 0
let needsSession = false
let fetchError: Error = new Error('no /api/fetch-text')
mock.module(path.join(SRC, 'platform/fetch.ts'), () => ({
  fetchText: async () => { fetchCalls += 1; throw fetchError },
  fetchTextNeedsSession: () => needsSession,
}))
// The author declines to sign in: no stored session, and ensureSession comes back empty.
let sessionAsks = 0
mock.module(path.join(SRC, 'billing/BillingSessionContext.tsx'), () => ({
  useBillingSession: () => ({ token: null, ensureSession: async () => { sessionAsks += 1; return null } }),
}))
const createItem = () => {}
mock.module('@seedprotocol/react', () => ({ useCreateItem: () => ({ createItem }) }))

const React = await import('react')
const { createRoot } = await import('react-dom/client')
const { act } = await import('react')
const { useImportPost } = await import('./useImportPost')
const { ApiError } = await import('~/helpers/permapressApi')

test('a failed import reports failure, clears isLoading and accepts a new submit', async () => {
  let api: ReturnType<typeof useImportPost> | undefined
  const Harness = () => { api = useImportPost(); return null }
  const root = createRoot(document.getElementById('root')!)
  await act(async () => { root.render(React.createElement(Harness)) })

  let first: unknown = 'pending'
  await act(async () => { void api!.importPost('https://example.com/a').then((post) => { first = post }) })
  await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
  expect(api!.status).toBe('failure')
  expect(api!.failedStep).toBe('fetch')
  expect(api!.isLoading).toBe(false)
  expect(first).toBeUndefined()

  await act(async () => { void api!.importPost('https://example.com/b') })
  await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
  expect(fetchCalls).toBe(2)
  expect(api!.isLoading).toBe(false)

  await act(async () => { root.unmount() })
})

test('on web, an author who does not sign in gets the sign-in failure and no fetch (0235)', async () => {
  needsSession = true
  const callsBefore = fetchCalls
  let api: ReturnType<typeof useImportPost> | undefined
  const Harness = () => { api = useImportPost(); return null }
  const root = createRoot(document.getElementById('root')!)
  await act(async () => { root.render(React.createElement(Harness)) })

  await act(async () => { void api!.importPost('https://example.com/c') })
  await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
  expect(sessionAsks).toBe(1)
  expect(fetchCalls).toBe(callsBefore)
  expect(api!.status).toBe('failure')
  expect(api!.failedStep).toBe('signIn')
  expect(api!.isLoading).toBe(false)

  await act(async () => { root.unmount() })
  needsSession = false
})

for (const { status, message, told } of [
  { status: 429, message: 'Too many requests. Try again later.', told: 'Too many requests. Try again later.' },
  { status: 504, message: 'Page fetch timed out', told: undefined },
]) {
  test(`a fetch the API answers with ${status} ${told ? 'passes on what it said' : 'keeps our own words'}`, async () => {
    fetchError = new ApiError(message, status)
    let api: ReturnType<typeof useImportPost> | undefined
    const Harness = () => { api = useImportPost(); return null }
    const root = createRoot(document.getElementById('root')!)
    await act(async () => { root.render(React.createElement(Harness)) })

    await act(async () => { void api!.importPost('https://example.com/d') })
    await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
    expect(api!.failedStep).toBe('fetch')
    expect(api!.failureMessage).toBe(told)

    await act(async () => { root.unmount() })
  })
}
