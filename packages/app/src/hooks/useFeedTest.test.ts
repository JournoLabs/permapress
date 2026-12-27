// Run test over a feed: one item at a time under one testId, and an answer is kept only while the
// test it belongs to is still the page's.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedItemTestResponse } from '~/helpers/autoPublishApi'
import type { FeedMapSavedConfig } from '~/helpers/feedMapDraft'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

type Body = { testId: string; item: object; itemIndex: number }
type Sent = { pipelineId: number; body: Body; resolve: (r: FeedItemTestResponse) => void; reject: (e: Error) => void }
let sent: Sent[] = []
const api = await import('~/helpers/autoPublishApi')
mock.module('~/helpers/autoPublishApi', () => ({
  ...api,
  testFeedItem: (_token: string, pipelineId: number, body: Body) =>
    new Promise<FeedItemTestResponse>((resolve, reject) => sent.push({ pipelineId, body, resolve, reject })),
}))

const { ApiError } = await import('~/helpers/permapressApi')
const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useFeedTest } = await import('./useFeedTest')

const item = (guid: string) => [
  { id: 'rss-title', kind: 'rssField' as const, label: 'title', value: `Title ${guid}` },
  { id: 'rss-guid', kind: 'rssField' as const, label: 'guid', value: guid },
]
const config: FeedMapSavedConfig = {
  feedUrl: 'https://example.com/rss',
  publicationSeedUid: '0xpub',
  mappings: [{ propertyName: 'title', sourceId: 'rss-title' }],
  publishWhen: { join: 'all', conditions: [{ field: 'rss-title', op: 'is-not', value: 'Links' }] },
}
const response = (over: Partial<FeedItemTestResponse> = {}): FeedItemTestResponse => ({
  outcome: 'publish', reason: null, field: null, unmet: null, heldAuthor: null, bag: { title: 'T' }, missing: [], ...over,
})

type Input = Parameters<typeof useFeedTest>[0]
let token: string | null
let openSession: (() => Promise<string | null>) | null
let refused: unknown[]
let noSession: number
let input: Input
let hook: ReturnType<typeof useFeedTest>
let root: ReturnType<typeof createRoot>
const Harness = (props: Input) => {
  hook = useFeedTest(props)
  return null
}
const render = (over: Partial<Input> = {}) => {
  input = { ...input, ...over }
  return act(async () => root.render(React.createElement(Harness, input)))
}
const run = () => act(async () => void hook.run())
const answer = (n: number, over?: Partial<FeedItemTestResponse>) => act(async () => sent[n]!.resolve(response(over)))
const fail = (n: number, message: string) => act(async () => sent[n]!.reject(new Error(message)))
const rows = () => hook.test?.rows.map((r) => [r.item.key, r.state, r.answer?.outcome ?? null])

beforeEach(async () => {
  sent = []
  token = 'token'
  openSession = null
  refused = []
  noSession = 0
  input = {
    pipelineId: 7,
    feedItems: ['a', 'b', 'c'].map(item),
    previewIndex: 1,
    settings: { page: config, saved: config },
    uidSwaps: new Map(),
    ensureSession: async () => (openSession ? openSession() : token),
    noteSupportRefusal: (err) => {
      refused.push(err)
      return false
    },
    onNoSession: () => void noSession++,
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await render()
})
// bun waits for a promise, and act returns only a thenable.
afterEach(async () => {
  await act(async () => root.unmount())
})

test('sends the previewed item first, one at a time, under one testId', async () => {
  await run()
  expect(sent).toHaveLength(1)
  expect(rows()).toEqual([['a', 'waiting', null], ['b', 'testing', null], ['c', 'waiting', null]])
  expect(hook.running).toBe(true)
  await answer(0)
  await answer(1, { outcome: 'skip', unmet: [0] })
  await answer(2)
  expect(sent.map((s) => s.body.itemIndex)).toEqual([1, 0, 2])
  expect(new Set(sent.map((s) => s.body.testId)).size).toBe(1)
  expect(sent[0]!.body.testId).toMatch(/^[0-9a-f-]{36}$/)
  expect(rows()).toEqual([['a', 'done', 'skip'], ['b', 'done', 'publish'], ['c', 'done', 'publish']])
  expect(hook.test!.rows[0]!.answer!.skipReason).toBe('Doesn’t meet “title is not Links”.')
  expect(hook.running).toBe(false)
})

test('sends the item’s ref and its index', async () => {
  await run()
  expect(sent[0]).toMatchObject({ pipelineId: 7, body: { item: { guid: 'b' }, itemIndex: 1 } })
})

test('Stop keeps the answers, drops the untested rows and ignores the one in flight', async () => {
  await run()
  await answer(0)
  await act(async () => hook.stop())
  await answer(1)
  expect(rows()).toEqual([['b', 'done', 'publish']])
  expect(hook.test).toMatchObject({ total: 3, running: false, problem: null })
  expect(sent).toHaveLength(2)
})

test('Stop before any answer leaves no test', async () => {
  await run()
  await act(async () => hook.stop())
  expect(hook.test).toBeNull()
  expect(hook.running).toBe(false)
})

test('a failed first request says the test didn’t run, and why', async () => {
  await run()
  await fail(0, 'Failed to fetch feed: The feed answered 503')
  expect(hook.test).toMatchObject({ rows: [], running: false, problem: { ran: false, reason: 'Failed to fetch feed: The feed answered 503' } })
  expect(sent).toHaveLength(1)
})

test('a failed third request keeps the two answers', async () => {
  await run()
  await answer(0)
  await answer(1)
  await fail(2, 'The feed answered 503')
  expect(rows()).toHaveLength(2)
  expect(hook.test).toMatchObject({ total: 3, running: false, problem: { ran: true, reason: 'The feed answered 503' } })
  expect(sent).toHaveLength(3)
})

test('support access withdrawn partway: the page hears of it and the reason is a sentence', async () => {
  await run()
  await answer(0)
  await fail(1, 'support_access_off')
  expect(refused).toHaveLength(1)
  expect(hook.test!.problem!.reason).toStartWith('The owner turned off support access.')
})

test('another Auto-publish mid-test clears it, and the late answer is dropped', async () => {
  await run()
  await render({ pipelineId: 8 })
  expect(hook.test).toBeNull()
  await answer(0)
  expect(hook.test).toBeNull()
  expect(hook.running).toBe(false)
  expect(sent).toHaveLength(1)
})

test('leaving the page mid-test sends nothing more', async () => {
  await run()
  await act(async () => root.unmount())
  await answer(0)
  expect(sent).toHaveLength(1)
  root = createRoot(document.body)
})

test('no session: nothing is sent, the page is told and there is no test', async () => {
  token = null
  await run()
  expect(sent).toHaveLength(0)
  expect(hook.test).toBeNull()
  expect(hook.running).toBe(false)
  expect(noSession).toBe(1)
})

test('an edit makes it stale; undoing the edit makes it current', async () => {
  await run()
  for (const n of [0, 1, 2]) await answer(n)
  expect(hook.stale).toBe(false)
  await render({ settings: { page: { ...config, feedUrl: 'https://example.com/other' }, saved: config } })
  expect(hook.stale).toBe(true)
  await render({ settings: { page: { ...config }, saved: config } })
  expect(hook.stale).toBe(false)
})

test('an assignment the server gets after the test started makes it stale', async () => {
  await run()
  await render({ settings: { page: config, saved: { ...config, publicationSeedUid: '0xother' } } })
  expect(hook.stale).toBe(true)
})

test('testAgain replaces one answer under a new testId and leaves the others', async () => {
  await run()
  await answer(0, { outcome: 'fail', reason: 'Could not extract this URL.' })
  await answer(1)
  await answer(2)
  await act(async () => void hook.testAgain('b'))
  expect(hook.running).toBe(true)
  expect(sent).toHaveLength(4)
  expect(sent[3]!.body.testId).not.toBe(sent[0]!.body.testId)
  await answer(3)
  expect(rows()).toEqual([['a', 'done', 'publish'], ['b', 'done', 'publish'], ['c', 'done', 'publish']])
  expect(hook.running).toBe(false)
})

test('testAgain that can’t reach the server, or is stopped, keeps the old answer', async () => {
  await run()
  await answer(0, { outcome: 'fail', reason: 'Old reason.' })
  await answer(1)
  await answer(2)
  await act(async () => void hook.testAgain('b'))
  await fail(3, 'The server answered 502')
  expect(hook.test).toMatchObject({ running: false, problem: { ran: true, reason: 'The server answered 502' } })
  expect(rows()![1]).toEqual(['b', 'done', 'fail'])
  await act(async () => void hook.testAgain('b'))
  expect(hook.test!.problem).toBeNull()
  await act(async () => hook.stop())
  await answer(4)
  expect(rows()![1]).toEqual(['b', 'done', 'fail'])
})

test('a second run() while running does nothing, the sign-in included', async () => {
  let signIn: (t: string) => void = () => {}
  openSession = () => new Promise((resolve) => (signIn = resolve))
  await run()
  await run()
  expect(hook.running).toBe(true)
  await act(async () => signIn('token'))
  await run()
  expect(sent).toHaveLength(1)
})

test('a session the server no longer accepts is said in words, not its code', async () => {
  await render({ noteSupportRefusal: null })
  await run()
  await answer(0)
  await act(async () => sent[1]!.reject(new ApiError('Invalid token', 401)))
  expect(hook.test?.problem).toEqual({ ran: true, reason: 'Your billing session ended. Run the test again to sign in.' })
})
