// The Auto-publish routes share one page. Opening another map starts it again; Save moving the URL
// to its new pipeline doesn't.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedItemRunResponse, FeedPipelineResponse } from '~/helpers/autoPublishApi'
import type { useFeedMapPersist } from '~/hooks/useFeedMapPersist'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  DOMParser: dom.window.DOMParser,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const WALLET = '0xada'
const pipeline = (id: number, over: Partial<FeedPipelineResponse> = {}) =>
  ({
    id,
    publicationSeedUid: `0xpub${id}`,
    feedUrl: `https://feed${id}.example.com/rss`,
    mappingDocument: { mappings: [{ sourceId: 'rss-title', propertyName: 'title' }] },
    publishWhen: { join: 'all', conditions: [] },
    unassignedAuthor: 'name_only',
    enabled: false,
    ...over,
  }) as unknown as FeedPipelineResponse
const xml = (url: string) =>
  `<rss version="2.0"><channel><title>Channel ${url}</title><item><title>Item of ${url}</title><guid>${url}</guid></item></channel></rss>`

let redesign = false
/** Held back until the test lets it go; everything else answers at once. */
let hold: { path: string; release: () => void; wait: Promise<void> } | null = null
const holding = (path: string) => {
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  hold = { path, release, wait }
}
const answer = async <T,>(path: string, value: T): Promise<T> => {
  if (hold?.path === path) await hold.wait
  return value
}
const api = await import('~/helpers/autoPublishApi')
mock.module('~/helpers/autoPublishApi', () => ({
  ...api,
  fetchFeedPipeline: (_t: string, id: number) => answer(`pipeline:${id}`, pipeline(id)),
  fetchFeedRuns: (_t: string, id: number) =>
    answer(`runs:${id}`, [{ id, itemKey: 'k', itemTitle: `Run of ${id}`, status: 'held', error: null, seedUid: null, createdAt: '2026-12-24T10:00:00Z' } as unknown as FeedItemRunResponse]),
  previewFeed: (_t: string, url: string) => answer(`sample:${url}`, { xml: xml(url), channelTitle: `Channel ${url}` }),
  resolveFeedUrl: async () => ({ class: 'unknown', contentType: '' }),
  fetchAutomationGrant: async () => ({ status: 'missing', needsEnroll: true }),
}))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ token: 't', sessionAddress: WALLET, ensureSession }),
}))
const ensureSession = async () => 't'
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => support }))
const support = { active: false }
mock.module('~/hooks/usePremiumEntitlement', () => ({
  usePremiumEntitlement: () => ({ billingEnabled: true, isPremium: true, loading: false }),
}))
const features = await import('~/helpers/features')
mock.module('~/helpers/features', () => ({
  ...features,
  useFeature: (name: string) => redesign && (name === 'auto-publish-redesign' || name === 'archive-migration'),
}))
const items: never[] = []
const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({ ...seedReact, useItems: () => ({ items, isLoading: false }) }))
const trash = await import('~/helpers/trash')
const noTrash = {}
mock.module('~/helpers/trash', () => ({ ...trash, useTrashItems: () => noTrash, isInTrash: () => false }))
const identities = { rows: [], owned: [] }
const identityRows = await import('~/hooks/useOwnedIdentityRows')
mock.module('~/hooks/useOwnedIdentityRows', () => ({ ...identityRows, useOwnedIdentityRows: () => identities }))
const noneRevoked = new Map()
mock.module('~/hooks/useRevokedSeeds', () => ({ useRevokedSeeds: () => noneRevoked }))
const holds = await import('~/hooks/useRunHold')
mock.module('~/hooks/useRunHold', () => ({ ...holds, useAutomationHold: () => null }))
mock.module('~/hooks/useRepublish', () => ({
  useRepublish: () => ({ migration: null, migrations: [], candidates: [], tests: [], reread: async () => {} }),
}))
mock.module('~/components/Republish/RepublishTab', () => ({ default: () => <p>republish tab</p> }))
mock.module('~/components/Feed/FeedMapPublishConfirm', () => ({ default: () => null }))
mock.module('~/components/Feed/SamplePageGuest', () => ({ default: () => null }))
mock.module('~/components/Feed/setup/PostPreview', () => ({ default: () => null }))
mock.module('durable-runs/react', () => ({ useRuns: () => [] }))
mock.module('~/services/runs/appRuns', () => ({ runs: {} }))
mock.module('~/hooks/useRecordPublishStep', () => ({ useRecordPublishStep: () => ({ label: null, index: 0 }) }))
// Save's run is another file's; this hands its result back to the page.
let persist: Parameters<typeof useFeedMapPersist>[0]
mock.module('~/hooks/useFeedMapPersist', () => ({
  useFeedMapPersist: (args: typeof persist) => {
    persist = args
    return { unsealedRecords: [], confirmEstimateItems: [], confirmRun: null }
  },
}))

const { act, StrictMode } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes, useNavigate, useLocation } = await import('react-router')
const { writeFeedMapDraft, readFeedMapDraft } = await import('~/helpers/feedMapDraft')
const { default: FeedMapPage } = await import('./FeedMapPage')

let go: ReturnType<typeof useNavigate>
let path = ''
const Router = () => {
  go = useNavigate()
  path = useLocation().pathname
  return (
    <Routes>
      <Route path="auto-publish">
        <Route index element={<p>the list</p>} />
        <Route path="new" element={<FeedMapPage />} />
        <Route path="draft/:draftId" element={<FeedMapPage />} />
        <Route path=":pipelineId" element={<FeedMapPage />} />
      </Route>
    </Routes>
  )
}
let root: ReturnType<typeof createRoot>
let host: HTMLElement
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))))
const open = async (at: string) => {
  await act(async () =>
    root.render(
      <StrictMode>
        <MemoryRouter initialEntries={[at]}>
          <Router />
        </MemoryRouter>
      </StrictMode>,
    ),
  )
  await settle()
}
const visit = async (to: string) => {
  await act(async () => void go(to))
  await settle()
}
const field = () => host.querySelector<HTMLInputElement>('#feed-url')!
const type = (value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(field(), value)
    field().dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
const said = () => host.textContent ?? ''
const page = () => ({
  feedUrl: persist.sample.feedUrl,
  sample: persist.sample.feedItems.length,
  mappings: persist.map.mappings.length,
  unassigned: persist.map.unassignedAuthor.mode,
  publication: persist.publication.publicationSeedUid,
  pipeline: persist.pipeline.pipeline?.id ?? null,
})
const EMPTY = { feedUrl: '', sample: 0, mappings: 0, unassigned: 'hold' as const, publication: '', pipeline: null }

const warn = console.warn
beforeEach(() => {
  console.warn = () => {}
  redesign = false
  hold = null
  localStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  console.warn = warn
})

test('a new map opened from a saved feed is empty, and its draft holds only what is typed', async () => {
  await open('/auto-publish/7')
  expect(page()).toEqual({ feedUrl: 'https://feed7.example.com/rss', sample: 1, mappings: 1, unassigned: 'name_only', publication: '0xpub7', pipeline: 7 })
  expect(said()).toContain('Run of 7')

  await visit('/auto-publish/new')
  expect(path).toStartWith('/auto-publish/draft/')
  expect(page()).toEqual(EMPTY)
  expect(field().value).toBe('')
  expect(said()).not.toContain('Run of 7')

  await type('https://other.example.com/rss')
  const draft = readFeedMapDraft(WALLET, path.split('/').at(-1)!)
  expect(draft).toMatchObject({ feedUrl: 'https://other.example.com/rss' })
  expect(draft?.mappings).toBeUndefined()
  expect(draft?.publicationSeedUid || '').toBe('')
})

test('a draft opened from a saved feed shows only what the draft has', async () => {
  writeFeedMapDraft(WALLET, 'b', { publicationSeedUid: '0xpubB', publicationLocalId: '' })
  await open('/auto-publish/7')
  await visit('/auto-publish/draft/b')
  expect(page()).toEqual({ ...EMPTY, publication: '0xpubB' })
})

test('one draft opened from another shows only its own', async () => {
  writeFeedMapDraft(WALLET, 'a', {
    feedUrl: 'https://a.example.com/rss',
    mappings: [{ sourceId: 'rss-title', propertyName: 'title' }],
    unassignedAuthor: { mode: 'name_only' },
  })
  writeFeedMapDraft(WALLET, 'b', { publicationSeedUid: '0xpubB', publicationLocalId: '' })
  await open('/auto-publish/draft/a')
  expect(page()).toMatchObject({ feedUrl: 'https://a.example.com/rss', sample: 1, mappings: 1, unassigned: 'name_only' })
  await visit('/auto-publish/draft/b')
  expect(page()).toEqual({ ...EMPTY, publication: '0xpubB' })
  await visit('/auto-publish/draft/a')
  expect(page()).toMatchObject({ feedUrl: 'https://a.example.com/rss', sample: 1, publication: '' })
})

test('Save moving the URL to its new pipeline keeps the page; a later map still starts empty', async () => {
  writeFeedMapDraft(WALLET, 'a', {
    feedUrl: 'https://a.example.com/rss',
    mappings: [{ sourceId: 'rss-title', propertyName: 'title' }],
  })
  await open('/auto-publish/draft/a')
  const kept = field()
  await act(async () => {
    persist.pipeline.setPipeline(pipeline(7, { feedUrl: 'https://a.example.com/rss' }))
    persist.onSaved(7, undefined)
  })
  await settle()
  expect(path).toBe('/auto-publish/7')
  expect(field()).toBe(kept)
  expect(page()).toMatchObject({ feedUrl: 'https://a.example.com/rss', sample: 1, mappings: 1, pipeline: 7 })
  // The saved feed was not read again: its runs would be here.
  expect(said()).not.toContain('Run of 7')

  await visit('/auto-publish/new')
  expect(page()).toEqual(EMPTY)
  await visit('/auto-publish/7')
  expect(page()).toMatchObject({ feedUrl: 'https://feed7.example.com/rss', pipeline: 7 })
})

for (const late of ['pipeline:7', 'sample:https://feed7.example.com/rss', 'runs:7']) {
  test(`an answer for the page left behind never fills the new one (${late.split(':')[0]})`, async () => {
    holding(late)
    await open('/auto-publish/7')
    await visit('/auto-publish/new')
    await act(async () => hold!.release())
    await settle()
    expect(page()).toEqual(EMPTY)
    expect(said()).not.toContain('Run of 7')
    // Nor does it leave the new page busy.
    expect(field().disabled).toBe(false)
  })
}

test('the chosen step starts again, and ?tab=republish still opens that tab', async () => {
  redesign = true
  await open('/auto-publish/7')
  const at = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(name))!
  await act(async () => at('Feed').click())
  expect(field()).not.toBeNull()
  await visit('/auto-publish/8?tab=republish')
  expect(said()).toContain('republish tab')
  await visit('/auto-publish/7')
  expect(said()).not.toContain('republish tab')
  // Feed is answered, so an unchosen page opens past it.
  expect(field()).toBeNull()
})
