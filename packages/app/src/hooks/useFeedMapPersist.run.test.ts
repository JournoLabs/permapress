// useFeedMapPersist against the real runs engine: what the page does with a Save or Turn on that
// ended without finishing. useFeedMapPersist.test.ts covers Run test, with the engine faked.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createLockTable, createRuns } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import type { FeedMapCloseDeps, FeedMapCloseInput } from '~/services/feedMapClose/feedMapCloseRun'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  DOMParser: dom.window.DOMParser,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { createFeedMapCloseRun } = await import('~/services/feedMapClose/feedMapCloseRun')

const REFUSED = 'Couldn’t read the feed: it answered 503. It stayed off.'
/** What the pipeline write does; null answers it. */
let refuse: string | null = null
let session: string | null = 'token'
const writes: FeedMapCloseInput[] = []
const deps: FeedMapCloseDeps = {
  publishState: async () => ({ process: 'none' }),
  retryPublish: () => {},
  restoreGaveUp: () => false,
  publishRecord: async (record) => ({ seedUid: `uid-${record.seedLocalId}` }),
  enroll: async () => {},
  savePipeline: async (_token, input) => {
    writes.push(input)
    if (refuse) throw new Error(refuse)
    return { id: 9 } as never
  },
  clearDraft: () => {},
  sleep: async () => {},
}
const engine = () =>
  createRuns({
    store: memoryStore(),
    definitions: [createFeedMapCloseRun(deps)],
    resources: { seed: () => true, session: () => session, wallet: () => ({ address: '0xabc' }) },
    bus: null,
    locks: createLockTable().locksFor('tab'),
  })
/** The app's one engine, as the hook imports it; each test gets its own. */
let live = engine()
const runs = new Proxy({} as typeof live, {
  get: (_t, key) => {
    const value = Reflect.get(live, key)
    return typeof value === 'function' ? value.bind(live) : value
  },
})
mock.module('~/services/runs/appRuns', () => ({
  get runs() {
    return runs
  },
}))
const { useRuns } = await import('durable-runs/react')
mock.module('durable-runs/react', () => ({
  useRuns: (_runs: unknown, filter: Parameters<typeof useRuns>[1]) => useRuns(live, filter),
}))
mock.module('~/helpers/autoPublishApi', () => ({
  testFeedPipeline: async () => ({}),
  fetchFeedRuns: async () => [],
}))
mock.module('~/hooks/useRecordPublishStep', () => ({ useRecordPublishStep: () => ({ label: null, index: 0 }) }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useFeedMapPersist } = await import('./useFeedMapPersist')
const publish = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({ ...publish, usePublishProcessesState: () => ({ records: [] }) }))
mock.module('~/hooks/usePublishLockHolders', () => ({
  usePublishLockHolders: () => new Map(),
  usePublishWalletAddresses: () => undefined,
}))
const { MemoryRouter } = await import('react-router')
const { useRunningCard } = await import('./useRunningCard')
const { default: RunningCard } = await import('~/components/Running/RunningCard')

const mapOf = (...names: string[]) => names.map((name) => ({ sourceId: `rss-${name}`, propertyName: name })) as never
let mappings = mapOf('title')
/** A publication with no uid is a draft, so Save opens the confirm. */
let publicationUid = '0xpub'
let publicationName: string | undefined = 'The Paper'
let error: string | null = null
let hook: ReturnType<typeof useFeedMapPersist>
const replaced: unknown[] = []
const noop = () => undefined
const Harness = () => {
  hook = useFeedMapPersist({
    ensureSession: async () => 'token',
    status: { setBusy: noop, setRunLive: noop, setStatusNote: noop, setError: (next: string | null) => void (error = next) },
    sample: { feedUrl: 'https://example.com/rss', sources: [], feedItems: [], feedXml: '', sampleIndex: 0, keepMapFor: noop },
    map: {
      mappings,
      publishWhen: { join: 'all', conditions: [] },
      unassignedAuthor: { mode: 'hold' },
      setUnassignedAuthor: noop,
      replaceMappings: (next: unknown) => void replaced.push(next),
    },
    publication: {
      setPublicationSeedUid: noop,
      publicationSeedUid: publicationUid,
      publicationLocalId: 'pub-local',
      publicationRows: [],
      displayName: publicationName ?? '',
      nameForWrite: publicationName,
      named: true,
    },
    identityRows: [],
    pipeline: { pipeline: { id: 9, publicationSeedUid: '0xpub', feedUrl: 'https://example.com/rss' }, setPipeline: noop, refreshAutomation: noop },
    setRuns: noop,
    openTestPlan: noop,
    supportToken: null,
    draftId: 'draft',
    walletLower: '0xabc',
    onSaved: noop,
  } as never)
  return null
}

/** The nav's card, which stays while pages come and go. */
const Card = () => React.createElement(RunningCard, { card: useRunningCard().card })
let nav: ReturnType<typeof createRoot>
let navHost: HTMLElement
const showCard = async () => {
  await act(async () => nav.render(React.createElement(MemoryRouter, null, React.createElement(Card))))
  await settle()
}
const cardSays = () => navHost.textContent ?? ''
const openCard = async () => {
  await act(async () => navHost.querySelector('a')!.click())
  await settle()
}
/** A Save that fails while its page is closed. */
const failElsewhere = async (over: Partial<FeedMapCloseInput> = {}) => {
  refuse = REFUSED
  act(() => root.unmount())
  const { id } = await live.start('feed-map-close', { ...saveInput(), ...over }, { subjects: ['feed-map:9'] })
  await live.wait(id, { ended: true })
  await showCard()
  expect(cardSays()).toContain('Couldn’t save the feed')
}

let root: ReturnType<typeof createRoot>
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))))
const render = async () => {
  await act(async () => root.render(React.createElement(Harness)))
  await settle()
}
const mount = async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await render()
}
const press = async (intent: 'save' | 'turnOn') => {
  await act(async () => hook.requestPersist(intent, null))
  await settle()
}
const confirm = async (intent: 'save' | 'turnOn') => {
  await act(async () => hook.finishPersist(intent, hook.confirmCopyState!.records, true))
  await settle()
}
const rows = () => live.list({ kind: 'feed-map-close' })

beforeEach(async () => {
  live = engine()
  refuse = null
  session = 'token'
  writes.length = replaced.length = 0
  mappings = mapOf('title')
  publicationUid = '0xpub'
  publicationName = 'The Paper'
  error = null
  navHost = document.body.appendChild(document.createElement('div'))
  nav = createRoot(navHost)
  await mount()
})
afterEach(() => {
  act(() => {
    root.unmount()
    nav.unmount()
  })
  live.close()
})

test('a refused Turn on with nothing to publish says why on the page, and is put away', async () => {
  refuse = REFUSED
  await press('turnOn')
  expect(writes).toHaveLength(1)
  expect(error).toBe(REFUSED)
  expect(hook.confirmRun).toBeNull()
  expect((await rows()).map((run) => [run.status, Boolean(run.dismissedAt)])).toEqual([['failed', true]])
})

test('a page that comes back to a refused Save says why', async () => {
  refuse = REFUSED
  act(() => root.unmount())
  await live.wait((await live.start('feed-map-close', saveInput(), { subjects: ['feed-map:9'] })).id, { ended: true })
  await mount()
  expect(error).toBe(REFUSED)
})

test('a Save that stopped partway says so', async () => {
  session = null
  const { id } = await live.start('feed-map-close', saveInput(), { subjects: ['feed-map:9'] })
  await settle()
  expect(error).toBeNull()
  await act(async () => live.abandon(id))
  await settle()
  expect(error).toBe('This stopped partway. Nothing else will change until you save again.')
})

test('after a refused Save, the next confirm is a new one and sends the map as it is now', async () => {
  refuse = REFUSED
  await press('save')
  refuse = null
  mappings = mapOf('title', 'summary')
  publicationUid = ''
  await render()
  await press('save')
  expect(hook.confirmCopyState?.needsConfirm).toBe(true)
  expect(hook.confirmRun).toBeNull()
  await confirm('save')
  expect(writes.at(-1)!.mappings).toEqual(mapOf('title', 'summary'))
  expect(hook.confirmRun?.state).toBe('done')
})

test('a confirm’s failed run opened over again gives way to the new confirm', async () => {
  refuse = REFUSED
  publicationUid = ''
  await render()
  await press('save')
  await confirm('save')
  expect(hook.confirmRun).toMatchObject({ state: 'failed', error: REFUSED })
  // Its failure belongs to the dialog, not the page's line (0242).
  expect(error).toBeNull()
  mappings = mapOf('title', 'summary')
  await render()
  await press('save')
  expect(hook.confirmRun).toBeNull()
  refuse = null
  await act(async () => hook.retryConfirm())
  await settle()
  expect(writes.at(-1)!.mappings).toEqual(mapOf('title', 'summary'))
})

test('a confirm’s failed run survives leaving the page, and Try again finishes it', async () => {
  refuse = REFUSED
  publicationUid = ''
  await render()
  await press('save')
  await confirm('save')
  act(() => root.unmount())
  await mount()
  expect(hook.confirmIntent).toBe('save')
  expect(hook.confirmRun).toMatchObject({ state: 'failed', error: REFUSED })
  refuse = null
  await act(async () => hook.retryConfirm())
  await settle()
  expect(hook.confirmRun?.state).toBe('done')
  expect(await rows()).toHaveLength(1)
})

test('a run waiting for a session is not put away by another press', async () => {
  session = null
  await live.start('feed-map-close', saveInput(), { subjects: ['feed-map:9'], dedupeKey: 'feed-map:9' })
  await settle()
  await press('save')
  const found = await rows()
  expect(found.map((run) => [run.status, Boolean(run.dismissedAt)])).toEqual([['waiting', false]])
  expect(hook.persistWorking).toBe('save')
  expect(error).toBeNull()
})

test('a failed Save opened from the Running card says why once', async () => {
  await failElsewhere()
  await openCard()
  expect(cardSays()).toBe('')
  await mount()
  expect(error).toBe(REFUSED)
  act(() => root.unmount())
  error = null
  await mount()
  expect(error).toBeNull()
  expect(hook.confirmRun).toBeNull()
})

test('a failed confirm opened from the Running card shows its reason, and Cancel ends it', async () => {
  const records = [{ kind: 'publication' as const, name: 'The Paper', seedLocalId: 'pub-local' }]
  await failElsewhere({
    records,
    confirm: { needsConfirm: true, title: 'Publish The Paper', body: [], confirmLabel: 'Publish and save', records },
  })
  await openCard()
  await mount()
  expect(hook.confirmRun).toMatchObject({ state: 'failed', error: REFUSED })
  await act(async () => hook.cancelConfirm())
  act(() => root.unmount())
  await mount()
  expect(hook.confirmRun).toBeNull()
})

test('a run opened from the Running card is on it again once tried again', async () => {
  await failElsewhere({ confirm: { needsConfirm: true, title: '', body: [], confirmLabel: '', records: [] } })
  await openCard()
  await mount()
  await act(async () => hook.retryConfirm())
  await settle()
  expect(cardSays()).toContain('Couldn’t save the feed')
})

test('Dismiss on the Running card puts a failed Save away for good', async () => {
  await failElsewhere()
  await act(async () => navHost.querySelector('button')!.click())
  await settle()
  expect(cardSays()).toBe('')
  await mount()
  expect(error).toBeNull()
})

test('a Save to another publication with no name clears the old one’s name', async () => {
  publicationUid = '0xother'
  publicationName = undefined
  await render()
  await press('save')
  expect(writes.at(-1)!.publicationName).toBeNull()
  // The saved publication whose name hasn't loaded keeps the stored one.
  publicationUid = '0xpub'
  await render()
  await press('save')
  expect(writes.at(-1)!.publicationName).toBeUndefined()
})

function saveInput(): FeedMapCloseInput {
  return {
    intent: 'save',
    records: [],
    mappings: mapOf('title'),
    publicationSeedUid: '0xpub',
    publicationNamed: true,
    publicationName: 'The Paper',
    unassignedAuthor: { mode: 'hold' },
    publishWhen: { join: 'all', conditions: [] },
    feedUrl: 'https://example.com/rss',
    pipelineId: 9,
    draftId: 'draft',
    walletLower: '0xabc',
    support: false,
    confirm: null,
  }
}
