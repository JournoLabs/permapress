// useFeedMapPersist's Run test: the guest says what the server's dry run said, and a request that
// fails is an error, never an answer composed in the browser.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedPipelineTestResponse } from '~/helpers/autoPublishApi'
import type { FeedMapTestPlan } from '~/helpers/feedMapTestPlan'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  DOMParser: dom.window.DOMParser,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { ApiError } = await import('~/helpers/permapressApi')
let answer: () => Promise<FeedPipelineTestResponse>
let token: string | null = 'token'
let readRuns: () => Promise<unknown[]> = async () => []
let closeRuns: object[] = []
const dismissed: string[] = []
const saved: (number | undefined)[] = []
mock.module('~/helpers/autoPublishApi', () => ({
  testFeedPipeline: () => answer(),
  fetchFeedRuns: () => readRuns(),
}))
mock.module('durable-runs/react', () => ({ useRuns: () => closeRuns }))
mock.module('~/hooks/useRecordPublishStep', () => ({ useRecordPublishStep: () => ({ label: null, index: 0 }) }))
mock.module('~/services/feedMapClose/feedMapCloseRun', () => ({
  closeInputOf: (run: { input: unknown }) => run.input,
  closeOutputOf: (run: { output: unknown }) => run.output,
  confirmRunOf: () => null,
  FEED_MAP_CLOSE_KIND: 'feed-map-close',
}))
mock.module('~/services/feedMapClose/feedMapRunShared', () => ({ closeProgress: () => null }))
mock.module('~/services/runs/appRuns', () => ({
  runs: { get: async () => null, dismiss: async (id: string) => void dismissed.push(id) },
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useFeedMapPersist } = await import('./useFeedMapPersist')

const sources = [
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The harbour that moved' },
] as never
const mappings = [{ sourceId: 'rss-title', propertyName: 'title' }] as never

const plans: FeedMapTestPlan[] = []
const errors: (string | null)[] = []
const notes: (string | null)[] = []
let runWrites = 0
let hook: ReturnType<typeof useFeedMapPersist>
const Harness = () => {
  hook = useFeedMapPersist({
    ensureSession: async () => token,
    status: {
      setBusy: () => undefined,
      setRunLive: () => undefined,
      setError: (next: unknown) => void errors.push(next as string | null),
      setStatusNote: (next: unknown) => void notes.push(next as string | null),
    },
    sample: { feedUrl: 'https://example.com/rss', sources, feedItems: [sources], feedXml: '', sampleIndex: 0, keepMapFor: () => undefined },
    map: {
      mappings,
      publishWhen: { join: 'all', conditions: [] },
      unassignedAuthor: { mode: 'hold' },
      setUnassignedAuthor: () => undefined,
      replaceMappings: () => undefined,
    },
    publication: { setPublicationSeedUid: () => undefined, publicationSeedUid: '', publicationLocalId: '', publicationRows: [], displayName: '', named: false },
    identityRows: [],
    pipeline: { pipeline: { id: 9 }, setPipeline: () => undefined, refreshAutomation: () => undefined },
    setRuns: () => void runWrites++,
    openTestPlan: (_model: unknown, plan: FeedMapTestPlan) => void plans.push(plan),
    supportToken: null,
    draftId: 'draft',
    walletLower: '0xabc',
    onSaved: (id: number | undefined) => void saved.push(id),
  } as never)
  return null
}

let root: ReturnType<typeof createRoot>
beforeEach(async () => {
  plans.length = errors.length = notes.length = dismissed.length = saved.length = 0
  closeRuns = []
  readRuns = async () => []
  runWrites = 0
  token = 'token'
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(React.createElement(Harness)))
})
afterEach(() => act(() => root.unmount()))

const run = (over: object) => ({
  id: 1,
  itemKey: 'k',
  itemTitle: 'The harbour that moved',
  status: 'Tested',
  error: null,
  seedUid: null,
  createdAt: '2026-12-24T10:00:00Z',
  ...over,
})
const runTest = () => act(async () => hook.handleRunTest())

test('a failed request is an error and composes nothing', async () => {
  answer = async () => {
    throw new ApiError('Failed to fetch feed: The feed answered 503', 502)
  }
  await runTest()
  expect(plans).toEqual([])
  expect(runWrites).toBe(0)
  expect(errors.at(-1)).toContain('The feed answered 503')
  expect(notes.at(-1)).toBeNull()
})

test('an answer with no run and no skip is an error too', async () => {
  answer = async () => ({})
  await runTest()
  expect(plans).toEqual([])
  expect(errors.at(-1)).toBeTruthy()
})

test('no session says to sign in and composes nothing', async () => {
  token = null
  await runTest()
  expect(plans).toEqual([])
  expect(errors.at(-1)).toBe('Sign in to billing to run a test.')
})

test('an item held on its author opens the guest as Would hold', async () => {
  answer = async () => ({
    run: run({ error: 'Nobody is assigned to Sam.', heldAuthor: 'Sam' }),
    bag: {},
    missing: [],
  })
  await runTest()
  expect(plans[0]!.held).toBe(true)
  expect(plans[0]!.summary).toBe('Would hold. Nobody is assigned to Sam.')
  expect(notes.at(-1)).toBe('Last test · The harbour that moved · would hold.')
})

test('an item the map can’t read opens the guest as Would fail', async () => {
  answer = async () => ({ run: run({ error: 'Could not extract this URL.' }), missing: [] })
  await runTest()
  expect(plans[0]!.summary).toBe('Would fail. Could not extract this URL.')
  expect(notes.at(-1)).toBe('Last test · The harbour that moved · would fail.')
})

test('a skipped item and a clean one keep their notes', async () => {
  answer = async () => ({ skipped: true })
  await runTest()
  expect(plans[0]!.summary).toBe('Would skip.')
  expect(runWrites).toBe(0)
  answer = async () => ({ run: run({}), bag: {}, missing: [] })
  await runTest()
  expect(notes.at(-1)).toBe('Last test · The harbour that moved · not published.')
  expect(runWrites).toBeGreaterThan(0)
})

const turnedOn = () => ({
  id: 'run-1',
  kind: 'feed-map-close',
  status: 'completed',
  input: { intent: 'turnOn', confirm: null },
  output: { publicationSeedUid: '0xpub', mappingDocument: { mappings: [] }, pipelineId: 9, saved: { id: 9 }, enabled: true, published: [] },
})

test('a finished Save hands the page its pipeline', async () => {
  closeRuns = [turnedOn()]
  await act(async () => root.render(React.createElement(Harness)))
  expect(saved).toEqual([9])
  expect(dismissed).toEqual(['run-1'])
})

test('a Save that finishes as its page goes away moves nobody, and is still put away', async () => {
  let answerRuns = () => {}
  readRuns = () => new Promise((resolve) => (answerRuns = () => resolve([])))
  closeRuns = [turnedOn()]
  await act(async () => root.render(React.createElement(Harness)))
  act(() => root.unmount())
  await act(async () => answerRuns())
  expect(saved).toEqual([])
  expect(dismissed).toEqual(['run-1'])
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
