// When View page may be offered (0290): the hook over a stubbed host, with the waits between asks cut.
import { afterAll, afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import * as probe from '~/helpers/publicPageProbe'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})
const HOST = 'https://permapress.xyz'
mock.module('~/helpers/publicHost', () => ({ publicHostOrigin: HOST }))
mock.module('~/helpers/publicPageProbe', () => ({ ...probe, probeDelay: (n: number) => (n === 0 ? 0 : 5) }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { usePublicPage } = await import('./usePublicPage')

type Args = Parameters<typeof usePublicPage>[0]
let now: ReturnType<typeof usePublicPage>
const seen: string[] = []
const Reader = (args: Args) => {
  now = usePublicPage(args)
  const said = now.page?.state === 'ready' ? now.page.url : (now.page?.state ?? 'none')
  if (seen.at(-1) !== said) seen.push(said)
  return null
}

const realFetch = globalThis.fetch
const realNow = Date.now
/** The path the host has the page at, or null; every ask reads it. */
let served: string | null
let asks = 0
/** The host sits behind a login or predates the probe, so no answer can be read. */
let unreadable = false
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  served = null
  asks = 0
  unreadable = false
  seen.length = 0
  root = createRoot(document.body.appendChild(document.createElement('div')))
  globalThis.fetch = (async () => {
    asks++
    if (unreadable) throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(served ? { ready: true, path: served } : { ready: false }), {
      status: served ? 200 : 404,
    })
  }) as unknown as typeof fetch
})
afterEach(() => {
  act(() => root.unmount())
  Date.now = realNow
})
afterAll(() => {
  globalThis.fetch = realFetch
})

const draw = (args: Args) => act(async () => root.render(<Reader {...args} />))
const pass = (ms = 30) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))
const seedUid = (n: number) => `0x${String(n).padStart(64, '0')}`

test('a recent page waits, then links the address the host gives and is not asked about again', async () => {
  const args = { seedUid: seedUid(1), url: `${HOST}/posts/one-00000000`, recent: true }
  await draw(args)
  await pass()
  expect(now.page).toEqual({ state: 'waiting' })
  served = '/the-ledger-aaaaaaaa/one-00000000'
  await pass()
  expect(now.page).toEqual({ state: 'ready', url: `${HOST}${served}` })
  const asked = asks
  await pass()
  act(() => root.unmount())
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await draw(args)
  await pass()
  expect(now.page).toEqual({ state: 'ready', url: `${HOST}${served}` })
  expect(asks).toBe(asked)
})

test('an older page links at once and nobody asks; no address is no page', async () => {
  await draw({ seedUid: seedUid(2), url: `${HOST}/posts/two-00000000`, recent: false })
  expect(now.page).toEqual({ state: 'ready', url: `${HOST}/posts/two-00000000` })
  await draw({ seedUid: seedUid(2), url: null, recent: true })
  await pass()
  expect(now.page).toBeNull()
  expect(asks).toBe(0)
})

test('after the window it is late, and Check again asks from the start', async () => {
  await draw({ seedUid: seedUid(3), url: `${HOST}/posts/three-00000000`, recent: true })
  await pass()
  const at = realNow()
  Date.now = () => at + probe.PROBE_WINDOW_MS
  await pass()
  expect(now.page).toEqual({ state: 'late' })
  const asked = asks
  await pass()
  expect(asks).toBe(asked)
  served = '/posts/three-00000000'
  await act(async () => now.checkAgain())
  await pass()
  expect(now.page).toEqual({ state: 'ready', url: `${HOST}/posts/three-00000000` })
})

test('a host that can’t be asked links as before, after three tries', async () => {
  unreadable = true
  const url = `${HOST}/posts/five-00000000`
  await draw({ seedUid: seedUid(5), url, recent: true })
  await pass()
  expect(now.page).toEqual({ state: 'ready', url })
  expect(asks).toBe(probe.UNREADABLE_ASKS)
})

test('a failed ask after a readable answer keeps waiting', async () => {
  await draw({ seedUid: seedUid(6), url: `${HOST}/posts/six-00000000`, recent: true })
  await pass()
  unreadable = true
  await pass(60)
  expect(now.page).toEqual({ state: 'waiting' })
})

test('after a move, the old address is linked until the host has the new one, and never kept', async () => {
  const from = { seedUid: seedUid(4), url: `${HOST}/the-ledger-aaaaaaaa/four-00000000`, recent: true, exact: true }
  served = '/the-ledger-aaaaaaaa/four-00000000'
  await draw(from)
  await pass()
  seen.length = 0
  // Published into another title; the indexer still has the version before.
  const to = { ...from, url: `${HOST}/salt-line-bbbbbbbb/four-00000000` }
  await draw(to)
  await pass()
  expect(now.page).toEqual({ state: 'ready', url: from.url })
  served = '/salt-line-bbbbbbbb/four-00000000'
  await pass()
  expect(now.page).toEqual({ state: 'ready', url: to.url })
  expect(seen).toEqual(['waiting', from.url, to.url])
})
