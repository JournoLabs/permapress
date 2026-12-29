// The Auto-publish routes share one page. Opening another map starts it again; Save moving the URL
// to its new pipeline doesn't.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FieldMapping, LookupEntry } from '@seedprotocol/mapping'
import type ConfirmType from '~/components/Feed/FeedMapPublishConfirm'
import type PostPreviewType from '~/components/Feed/setup/PostPreview'
import type SamplePageGuestType from '~/components/Feed/SamplePageGuest'
import type RepublishTabType from '~/components/Republish/RepublishTab'
import type { Candidate, Migration } from '~/helpers/republishApi'
import type { FeedLink } from '~/helpers/feedLinkApi'
import type { FeedItemRunResponse, FeedItemTestResponse, FeedPipelineResponse, FeedResolveResponse } from '~/helpers/autoPublishApi'
import type { OwnedIdentity } from '~/hooks/useOwnedIdentityRows'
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
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  DOMParser: dom.window.DOMParser,
  XMLSerializer: dom.window.XMLSerializer,
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  HTMLInputElement: dom.window.HTMLInputElement,
  NodeFilter: dom.window.NodeFilter,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  IS_REACT_ACT_ENVIRONMENT: true,
})

// jsdom doesn't lay out, so it has nothing to scroll.
dom.window.Element.prototype.scrollIntoView = () => {}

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
/** Over the pipeline the server has. */
let saved: Partial<FeedPipelineResponse> = {}
const withAuthors = (entries: LookupEntry[]): FieldMapping[] => [
  { sourceId: 'rss-title', propertyName: 'title' },
  { sourceId: 'rss-guid', propertyName: 'authors', resolve: 'lookup', lookup: { entries } },
]
/** Guids of a feed's items after its first. */
let moreItems: string[] = []
const xml = (url: string) =>
  `<rss version="2.0"><channel><title>Channel ${url}</title>${[url, ...moreItems]
    .map((guid) => `<item><title>Item of ${guid}</title><guid>${guid}</guid></item>`)
    .join('')}</channel></rss>`
/** The name the pipeline's one run is held for. */
let heldAuthor: string | null = null
/** What the server answers for each tested item, by guid; null is a request that fails. */
let tested: (guid: string) => Partial<FeedItemTestResponse> | null = () => ({})

let redesign = false
/** The feed-link-back flag, with its capability. */
let linkOn = false
/** What the server says of a feed's link; a check answers with `afterCheck`. */
let link: Partial<FeedLink> = {}
let afterCheck: Partial<FeedLink> = {}
const linkOf = (over: Partial<FeedLink>): FeedLink => ({
  id: 1, feedUrl: '', publicationSeedUid: '', site: 'feed7.example.com', siteUrl: null, ownPage: null, namesMany: false,
  state: 'not_checked', passed: false, checkedAt: null, pages: [], error: null, passedAt: null, foundOn: null,
  phrase: 'permapress-ab12', phraseExpiresAt: null, ...over,
})
const PASSED: Partial<FeedLink> = { state: 'passed', passed: true, foundOn: 'https://feed7.example.com/about' }
/** The API hasn't said which layout it can serve. */
let layoutPending = false
/** Held back until the test lets it go; everything else answers at once. */
let hold: { path: string; release: () => void; wait: Promise<void> } | null = null
const holding = (path: string) => {
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  hold = { path, release, wait }
}
/** What resolving an address answers, over a page nothing can be read from. */
let probed: Record<string, Partial<FeedResolveResponse>> = {}
/** Paths that answer with an error until the test clears them. */
const failing = new Set<string>()
/** Every path asked for, in order. */
const asked: string[] = []
const answer = async <T,>(path: string, value: T): Promise<T> => {
  asked.push(path)
  if (hold?.path === path) await hold.wait
  if (failing.has(path)) throw new Error(`${path} failed`)
  return value
}
const api = await import('~/helpers/autoPublishApi')
mock.module('~/helpers/autoPublishApi', () => ({
  ...api,
  fetchFeedPipeline: (_t: string, id: number) => answer(`pipeline:${id}`, pipeline(id, saved)),
  fetchFeedRuns: (_t: string, id: number) =>
    answer(`runs:${id}`, [{ id, itemKey: 'k', itemTitle: `Run of ${id}`, status: 'held', error: null, seedUid: null, createdAt: '2026-12-24T10:00:00Z', heldAuthor } as unknown as FeedItemRunResponse]),
  releaseHeldAuthor: (_t: string, id: number, name: string) => answer(`release:${id}:${name}`, []),
  previewFeed: (_t: string, url: string) => answer(`sample:${url}`, { xml: xml(url), channelTitle: `Channel ${url}` }),
  testFeedItem: async (_t: string, _id: number, body: { item: { guid?: string } }) => {
    const guid = body.item.guid!
    const said = await answer(`test:${guid}`, tested(guid))
    if (!said) throw new Error('The feed answered 503')
    return { outcome: 'publish', reason: null, field: null, unmet: null, heldAuthor: null, missing: [], bag: { title: `Server ${guid}` }, ...said }
  },
  resolveFeedUrl: (_t: string, url: string) => answer(`probe:${url}`, { class: 'unknown', contentType: '', ...probed[url] }),
  putFeedAuthors: (_t: string, id: number, entries: LookupEntry[]) =>
    answer(`authors:${id}`, { pipeline: pipeline(id, { ...saved, mappingDocument: { mappings: withAuthors(entries) } as never }) }),
  fetchAutomationGrant: async () => ({ status: 'missing', needsEnroll: true }),
}))
type Billing = { token: string | null; sessionAddress: string | null; walletAddress: string | null }
const SIGNED_IN: Billing = { token: 't', sessionAddress: WALLET, walletAddress: WALLET }
/** The provider's value: a new token or wallet makes a new `ensureSession`, as the real one does. */
const billingOf = (over: Partial<Billing> = {}) => {
  const now = { ...SIGNED_IN, ...over }
  return { ...now, ensureSession: async () => now.token }
}
let billing = billingOf()
mock.module('~/helpers/feedLinkApi', () => ({
  openFeedLink: (_t: string, body: { feedUrl: string }) => answer(`link:${body.feedUrl}`, linkOf(link)),
  getFeedLink: async () => linkOf(link),
  checkFeedLink: async () => {
    link = afterCheck
    return answer('check', linkOf(link))
  },
}))
mock.module('~/components/Handles/useHandles', () => ({ useHandles: () => ({ list: null }) }))
const billingReaders = new Set<() => void>()
const setBilling = async (over: Partial<Billing>) => {
  await act(async () => {
    billing = billingOf(over)
    for (const reader of billingReaders) reader()
  })
  await settle()
}
const subscribeBilling = (reader: () => void) => {
  billingReaders.add(reader)
  return () => void billingReaders.delete(reader)
}
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => useSyncExternalStore(subscribeBilling, () => billing),
}))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => support }))
let support: Record<string, unknown> = { active: false }
const PREMIUM = { billingEnabled: true, isPremium: true, loading: false }
let premium = PREMIUM
const setPremium = async (over: Partial<typeof PREMIUM>) => {
  await act(async () => {
    premium = { ...PREMIUM, ...over }
    for (const reader of billingReaders) reader()
  })
  await settle()
}
mock.module('~/hooks/usePremiumEntitlement', () => ({
  usePremiumEntitlement: () => useSyncExternalStore(subscribeBilling, () => premium),
}))
const features = await import('~/helpers/features')
mock.module('~/helpers/features', () => ({
  ...features,
  useFeature: (name: string) =>
    name === 'feed-link-back' ? linkOn : redesign && (name === 'auto-publish-redesign' || name === 'archive-migration'),
  useFeatureState: () => ({ on: redesign && !layoutPending, pending: layoutPending }),
}))
const items: never[] = []
/** Turn on is drawn only for a title with a name, so the link's tests have one. */
const titles = [{ seedUid: '0xpub7', name: 'The Mag' }]
const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({ ...seedReact, useItems: ({ modelName }: { modelName: string }) => ({ items: linkOn && modelName === 'Publication' ? titles : items, isLoading: false }) }))
const trash = await import('~/helpers/trash')
const noTrash = {}
mock.module('~/helpers/trash', () => ({ ...trash, useTrashItems: () => noTrash, isInTrash: () => false }))
const identities: { rows: never[]; owned: OwnedIdentity[] } = { rows: [], owned: [] }
const identityRows = await import('~/hooks/useOwnedIdentityRows')
mock.module('~/hooks/useOwnedIdentityRows', () => ({ ...identityRows, useOwnedIdentityRows: () => identities }))
const noneRevoked = new Map()
mock.module('~/hooks/useRevokedSeeds', () => ({ useRevokedSeeds: () => noneRevoked }))
const holds = await import('~/hooks/useRunHold')
mock.module('~/hooks/useRunHold', () => ({ ...holds, useAutomationHold: () => null }))
/** The pipeline's Re-publish as the server has it; null is none. */
let migration: Pick<Migration, 'id' | 'status'> | null = null
const found = [31, 32].map((id) => ({ id, state: 'inspected', publishedAt: null })) as unknown as Candidate[]
mock.module('~/hooks/useRepublish', () => ({
  useRepublish: () => ({ migration, migrations: [], candidates: found, tests: [], reread: async () => {} }),
}))
const republishApi = await import('~/helpers/republishApi')
mock.module('~/helpers/republishApi', () => ({
  ...republishApi,
  getSample: (_t: string, id: number, index: number) =>
    answer(`republish-sample:${id}:${index}`, { rawItem: { title: `Post ${index}` }, candidateId: 31, index, count: 2 }),
}))
let republishTab: React.ComponentProps<typeof RepublishTabType>
mock.module('~/components/Republish/RepublishTab', () => ({
  default: (props: typeof republishTab) => {
    republishTab = props
    return <p>republish tab</p>
  },
}))
/** The confirm that is open, of the page's two. */
let confirm: React.ComponentProps<typeof ConfirmType>
mock.module('~/components/Feed/FeedMapPublishConfirm', () => ({
  default: (props: typeof confirm) => {
    if (props.open) confirm = props
    return props.open ? <p>Confirm: {props.copy?.title}</p> : null
  },
}))
const toasts: string[] = []
const toast = await import('~/helpers/toast')
mock.module('~/helpers/toast', () => ({ ...toast, outcomeToast: (text: string) => void toasts.push(text) }))
const creating = await import('~/helpers/createIdentity')
mock.module('~/helpers/createIdentity', () => ({
  ...creating,
  createIdentity: async ({ displayName }: { displayName: string }) => ({ seedLocalId: `${displayName}-local` }),
  madeIdentity: (ref: string) => (ref.endsWith('-local') ? { displayName: ref.slice(0, -'-local'.length) } : undefined),
}))
let samplePage: React.ComponentProps<typeof SamplePageGuestType>
mock.module('~/components/Feed/SamplePageGuest', () => ({
  default: (props: typeof samplePage) => {
    samplePage = props
    return null
  },
}))
let preview: React.ComponentProps<typeof PostPreviewType>
mock.module('~/components/Feed/setup/PostPreview', () => ({
  default: (props: typeof preview) => {
    preview = props
    return null
  },
}))
let assignAuthor: (entries: LookupEntry[]) => void
const authorsSection = await import('~/components/Feed/AuthorsSection')
mock.module('~/components/Feed/AuthorsSection', () => ({
  ...authorsSection,
  default: ({ onChange }: { onChange: typeof assignAuthor }) => {
    assignAuthor = onChange
    return null
  },
}))
mock.module('durable-runs/react', () => ({ useRuns: () => [] }))
mock.module('~/services/runs/appRuns', () => ({ runs: {} }))
mock.module('~/hooks/useRecordPublishStep', () => ({ useRecordPublishStep: () => ({ label: null, index: 0 }) }))
// Save's run is another file's; this hands its result back to the page.
let persist: Parameters<typeof useFeedMapPersist>[0]
/** An ended Save the page finds as it opens. */
let failWith: string | null = null
/** What Save's hook answers over a page with nothing to confirm. */
let persisted: Partial<ReturnType<typeof useFeedMapPersist>> = {}
mock.module('~/hooks/useFeedMapPersist', () => ({
  useFeedMapPersist: (args: typeof persist) => {
    persist = args
    const { setError } = args.status
    useEffect(() => {
      if (failWith) setError(failWith)
    }, [setError])
    return { unsealedRecords: [], confirmEstimateItems: [], confirmRun: null, ...persisted }
  },
}))

const { act, StrictMode, useEffect, useSyncExternalStore } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes, useNavigate, useLocation } = await import('react-router')
const { writeFeedMapDraft, readFeedMapDraft } = await import('~/helpers/feedMapDraft')
const { default: FeedMapPage } = await import('./FeedMapPage')

let go: ReturnType<typeof useNavigate>
let path = ''
let search = ''
const Router = () => {
  go = useNavigate()
  const at = useLocation()
  path = at.pathname
  search = at.search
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
  linkOn = false
  link = {}
  afterCheck = {}
  saved = {}
  probed = {}
  support = { active: false }
  layoutPending = false
  migration = null
  moreItems = []
  tested = () => ({})
  hold = null
  failWith = null
  persisted = {}
  heldAuthor = null
  premium = PREMIUM
  failing.clear()
  asked.length = 0
  toasts.length = 0
  identities.owned = []
  billing = billingOf()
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

const currentStep = () => host.querySelector('.setup-steps [aria-current="step"]')?.getAttribute('data-step')

test('Open in Setup shapes that post, and a reload stays on Setup', async () => {
  redesign = true
  linkOn = true
  link = PASSED
  migration = { id: 5, status: 'done' }
  await open('/auto-publish/7?tab=republish')
  await act(async () => republishTab.onOpenInSetup(31))
  await settle()
  expect(asked).toContain('republish-sample:5:0')
  expect(currentStep()).toBe('shape')

  // The address is what a reload opens.
  expect(search).toBe('')
})

const wait = (ms: number) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))
const TYPED = 'https://typed.example.com/rss'

test('Setup loads a typed address once typing pauses, and not a half-typed one', async () => {
  redesign = true
  await open('/auto-publish/new')
  await type('https://typed')
  await wait(900)
  expect(asked.filter((p) => p.startsWith('sample:'))).toEqual([])
  await type('https://typed.example.com/r')
  await wait(400)
  await type(TYPED)
  await wait(600)
  expect(asked.filter((p) => p.startsWith('sample:'))).toEqual([])
  await wait(300)
  expect(asked.filter((p) => p.startsWith('sample:'))).toEqual([`sample:${TYPED}`])
  expect(page()).toMatchObject({ feedUrl: TYPED, sample: 1 })
})

test('a typed address waits while the page is busy', async () => {
  redesign = true
  await open('/auto-publish/new')
  await type(TYPED)
  await act(async () => persist.status.setBusy(true))
  await wait(900)
  expect(asked).not.toContain(`sample:${TYPED}`)
  await act(async () => persist.status.setBusy(false))
  await wait(600)
  expect(asked).toContain(`sample:${TYPED}`)
})

test('leaving the page drops the load a typed address was waiting for', async () => {
  redesign = true
  await open('/auto-publish/new')
  await type(TYPED)
  await visit('/auto-publish')
  await wait(900)
  expect(asked).not.toContain(`sample:${TYPED}`)
})

const CUSTOM = [{ sourceId: 'rss-guid', propertyName: 'summary' }] as never
/** A pipeline on a site with no feed, whose Re-publish has found its posts. */
const openFeedless = async () => {
  redesign = true
  saved = { feedUrl: '' }
  migration = { id: 5, status: 'done' }
  await open('/auto-publish/7')
}
const FIRST_POST = 'republish-sample:5:0'
const requests = (path: string) => asked.filter((p) => p === path).length
const tryAgain = () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Try again')
const pressTryAgain = async () => {
  await act(async () => tryAgain()!.click())
  await settle()
}

test('a site with no feed takes its sample from the Re-publish, once', async () => {
  await openFeedless()
  expect(page()).toMatchObject({ sample: 1, mappings: 1 })
  expect(requests(FIRST_POST)).toBe(1)
  expect(tryAgain()).toBeUndefined()
})

test('a Re-publish sample that fails is asked for once, until Try again is pressed', async () => {
  failing.add(FIRST_POST)
  await openFeedless()
  expect(said()).toContain(`${FIRST_POST} failed`)
  // Renders since then ask for nothing.
  await act(async () => persist.status.setStatusNote('something else'))
  await settle()
  expect(requests(FIRST_POST)).toBe(1)

  await pressTryAgain()
  expect(requests(FIRST_POST)).toBe(2)
  expect(tryAgain()).toBeDefined()

  // An edit made meanwhile stays.
  await act(async () => persist.map.replaceMappings(CUSTOM))
  failing.clear()
  await pressTryAgain()
  expect(page()).toMatchObject({ sample: 1 })
  expect(mapped()).toEqual(['summary'])
  expect(tryAgain()).toBeUndefined()
})

test('a pipeline loaded again for another wallet takes its Re-publish sample again', async () => {
  await openFeedless()
  await setBilling({ token: 't2', sessionAddress: '0xbob', walletAddress: '0xbob' })
  expect(requests('pipeline:7')).toBe(2)
  expect(requests(FIRST_POST)).toBe(2)
  expect(page()).toMatchObject({ sample: 1 })
})

test('Open in Setup that fails tries the same post again', async () => {
  redesign = true
  migration = { id: 5, status: 'done' }
  failing.add('republish-sample:5:1')
  await open('/auto-publish/7?tab=republish')
  await act(async () => republishTab.onOpenInSetup(32))
  await settle()
  failing.clear()
  await pressTryAgain()
  expect(requests('republish-sample:5:1')).toBe(2)
  expect(preview.itemIndex).toBe(1)
  expect(tryAgain()).toBeUndefined()
})

const loadSample = async () => {
  const button = [...host.querySelectorAll('button')].find((b) => /load sample/i.test(b.textContent ?? ''))!
  await act(async () => button.click())
  await settle()
}
const mapped = () => persist.map.mappings.map((mapping) => mapping.propertyName)

test('Load sample keeps a saved map after the page’s own load failed', async () => {
  failing.add('sample:https://feed7.example.com/rss')
  await open('/auto-publish/7')
  expect(page()).toMatchObject({ sample: 0, mappings: 1 })
  failing.clear()
  await loadSample()
  expect(page()).toMatchObject({ sample: 1 })
  expect(mapped()).toEqual(['title'])
})

test('Load sample keeps a restored draft’s map after the page’s own load failed', async () => {
  writeFeedMapDraft(WALLET, 'a', { feedUrl: 'https://a.example.com/rss', mappings: CUSTOM })
  failing.add('sample:https://a.example.com/rss')
  await open('/auto-publish/draft/a')
  expect(page()).toMatchObject({ sample: 0, mappings: 1 })
  failing.clear()
  await loadSample()
  expect(page()).toMatchObject({ sample: 1 })
  expect(mapped()).toEqual(['summary'])
})

test('Load sample maps another address afresh, and a failed try at one leaves the saved map its own', async () => {
  await open('/auto-publish/7')
  await type('https://other.example.com/rss')
  failing.add('sample:https://other.example.com/rss')
  await loadSample()
  await type('https://feed7.example.com/rss')
  await loadSample()
  expect(mapped()).toEqual(['title'])

  failing.clear()
  await type('https://other.example.com/rss')
  await loadSample()
  expect(mapped()).toContain('slug')
})

test('Load sample keeps the map just saved under a new address', async () => {
  await open('/auto-publish/7')
  await type('https://other.example.com/rss')
  await act(async () => persist.sample.keepMapFor('https://other.example.com/rss'))
  await loadSample()
  expect(mapped()).toEqual(['title'])
})

const edit = () => act(async () => persist.map.replaceMappings(CUSTOM))

test('a renewed session keeps unsaved edits', async () => {
  await open('/auto-publish/7')
  await edit()
  await type('https://other.example.com/rss')
  // The token expires, then the author signs in again.
  await setBilling({ token: null, sessionAddress: null })
  await setBilling({ token: 't2' })
  expect(mapped()).toEqual(['summary'])
  expect(page()).toMatchObject({ feedUrl: 'https://other.example.com/rss', pipeline: 7 })
  expect(asked.filter((path) => path === 'pipeline:7')).toHaveLength(1)
})

test('a renewed session keeps edits made after Save moved the page to its pipeline', async () => {
  writeFeedMapDraft(WALLET, 'a', { feedUrl: 'https://a.example.com/rss', mappings: CUSTOM })
  await open('/auto-publish/draft/a')
  await act(async () => {
    persist.pipeline.setPipeline(pipeline(7, { feedUrl: 'https://a.example.com/rss' }))
    persist.onSaved(7, undefined)
  })
  await settle()
  await setBilling({ token: 't2' })
  expect(mapped()).toEqual(['summary'])
  expect(asked).not.toContain('pipeline:7')
})

test('a session renewed after a failed first load opens the pipeline', async () => {
  failing.add('pipeline:7')
  await open('/auto-publish/7')
  expect(page()).toEqual(EMPTY)
  failing.clear()
  await setBilling({ token: 't2' })
  expect(page()).toMatchObject({ sample: 1, mappings: 1, pipeline: 7 })
})

test('a wallet that connects after the page opens gets its pipeline', async () => {
  billing = billingOf({ token: null, sessionAddress: null, walletAddress: null })
  await open('/auto-publish/7')
  expect(page()).toEqual(EMPTY)
  await setBilling({})
  expect(page()).toMatchObject({ sample: 1, mappings: 1, pipeline: 7 })
})

test('a session signed while the pipeline loads doesn’t load it twice', async () => {
  holding('pipeline:7')
  await open('/auto-publish/7')
  await setBilling({ token: 't2' })
  await act(async () => hold!.release())
  await settle()
  expect(page()).toMatchObject({ pipeline: 7 })
  expect(asked.filter((path) => path === 'pipeline:7')).toHaveLength(1)
})

test('another wallet reads the route again, and never sees what the first had', async () => {
  await open('/auto-publish/7')
  await edit()
  failing.add('pipeline:7')
  await setBilling({ token: 't2', sessionAddress: '0xbob', walletAddress: '0xbob' })
  expect(page()).toMatchObject({ sample: 0, mappings: 0, pipeline: null })
})

test('a late answer for the first wallet never fills the page for the second', async () => {
  holding('pipeline:7')
  await open('/auto-publish/7')
  const first = hold!
  hold = null
  failing.add('pipeline:7')
  await setBilling({ token: 't2', sessionAddress: '0xbob', walletAddress: '0xbob' })
  failing.clear()
  await act(async () => first.release())
  await settle()
  expect(page()).toMatchObject({ sample: 0, mappings: 0, pipeline: null })
})

test('a failure found as a draft opens is still there once its sample has loaded', async () => {
  writeFeedMapDraft(WALLET, 'a', { feedUrl: 'https://a.example.com/rss', mappings: CUSTOM })
  failWith = 'Couldn’t read the feed.'
  await open('/auto-publish/draft/a')
  expect(page()).toMatchObject({ sample: 1 })
  expect(said()).toContain('Couldn’t read the feed.')
})

const FEED7 = 'https://feed7.example.com/rss'
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === name) as HTMLButtonElement | undefined
const press = async (name: string) => {
  await act(async () => button(name)!.click())
  await settle()
}
const step = (name: string) => [...host.querySelectorAll<HTMLButtonElement>('[data-step]')].find((b) => b.textContent!.includes(name))!
const row = (title: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find((b) => b.textContent!.includes(title))!

test('until the API says which layout it can serve, neither shows', async () => {
  redesign = true
  layoutPending = true
  await open('/auto-publish/7')
  expect(said()).toContain('Opening Auto-publish…')
  expect(field()).toBeNull()
})

test('Run test answers in the Publish step, and the preview is the server’s post', async () => {
  redesign = true
  moreItems = ['b', 'c']
  tested = (guid) =>
    guid === 'b' ? { outcome: 'hold', reason: 'Missing html.', field: 'html', missing: ['html'], bag: { title: 'Held b' } } : {}
  await open('/auto-publish/7')
  await press('Run test')
  expect(step('Publish').getAttribute('aria-current')).toBe('step')
  expect(step('Publish').textContent).toContain('2 would publish · 1 would hold')
  expect(asked.filter((path) => path.startsWith('test:'))).toEqual([`test:${FEED7}`, 'test:b', 'test:c'])
  expect(preview.answer).toEqual({ kind: 'publish', line: 'Would publish as shown here.' })
  expect(preview.model!.post!.title).toBe(`Server ${FEED7}`)
  expect(preview.itemXml).toContain(`<guid>${FEED7}</guid>`)
  expect(persist.pipeline.pipeline!.enabled).toBe(false)

  await act(async () => row('Item of b').click())
  await settle()
  expect(preview).toMatchObject({ itemIndex: 1, markedField: 'html', answer: { kind: 'hold', line: 'Would hold. Missing html.' } })
  expect(preview.model!.post!.title).toBe('Held b')

  await press('Choose another source')
  expect(step('Shape').getAttribute('aria-current')).toBe('step')
  expect(said()).toContain('Would hold. Missing html.')
  expect(said()).not.toContain('Changed.')
  await edit()
  expect(said()).toContain('Changed. Save, then run the test again to check it.')
  // The answer was for the settings before the edit.
  expect(preview.answer).toBeNull()
  expect(preview.markedField).toBeNull()
  expect(preview.model!.post!.title).not.toBe('Held b')

  await act(async () => preview.onNext!())
  await settle()
  await press('Back to the test')
  expect(step('Publish').getAttribute('aria-current')).toBe('step')
  expect(preview.itemIndex).toBe(1)
  expect(said()).toContain('Settings changed since this test')
  expect(step('Publish').textContent).toContain('Saved · off')
})

test('while a test runs its settings can’t change, and Stop still works', async () => {
  redesign = true
  moreItems = ['b']
  await open('/auto-publish/7')
  holding('test:b')
  await press('Run test')
  expect(step('Publish').textContent).toContain('Testing…')
  expect(button('Stop')!.closest('fieldset')!.disabled).toBe(false)
  await act(async () => step('Feed').click())
  expect(field().closest('fieldset')!.disabled).toBe(true)
  await act(async () => step('Publish').click())
  await press('Stop')
  expect(said()).toContain('Tested 1 of 2')
  await act(async () => step('Feed').click())
  expect(field().closest('fieldset')!.disabled).toBe(false)
  await act(async () => hold!.release())
  await settle()
  expect(step('Publish').textContent).toContain('Tested 1 of 2')
})

test('a test that couldn’t start says why, and the preview claims no answer', async () => {
  redesign = true
  tested = () => null
  await open('/auto-publish/7')
  await press('Run test')
  expect(said()).toContain('The test didn’t run.')
  expect(said()).toContain('The feed answered 503')
  expect(host.querySelector('[role="alert"]')).toBeNull()
  expect(preview.answer).toBeNull()
  expect(preview.model!.post!.title).toBe(`Item of ${FEED7}`)
})

test('without a session Run test says to sign in', async () => {
  redesign = true
  await open('/auto-publish/7')
  await setBilling({ token: null, sessionAddress: WALLET })
  await press('Run test')
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('Sign in to billing to run a test.')
  expect(asked.some((path) => path.startsWith('test:'))).toBe(false)
})

const B_URL = 'https://feed7.example.com/b'
/** Opens the held row for B, whose page the sample is still reading. */
const openSlowRow = async (said: Partial<FeedItemTestResponse>) => {
  redesign = true
  moreItems = [B_URL]
  tested = (guid) => (guid === B_URL ? said : {})
  await open('/auto-publish/7')
  await press('Run test')
  holding(`probe:${B_URL}`)
  await act(async () => row(`Item of ${B_URL}`).click())
  await settle()
  expect(asked).toContain(`probe:${B_URL}`)
}

test('a source chosen while the picked item is still loading is kept', async () => {
  await openSlowRow({ outcome: 'hold', reason: 'Missing html.', field: 'html', missing: ['html'], bag: { title: 'Held b' } })
  await press('Choose another source')
  await edit()
  await act(async () => hold!.release())
  await settle()
  expect(mapped()).toEqual(['summary'])
  expect(said()).toContain('Changed. Save, then run the test again to check it.')
})

test('an answer with no post waits for its item, rather than sit over the last one', async () => {
  await openSlowRow({ outcome: 'skip', unmet: [], bag: null })
  expect(preview).toMatchObject({ itemIndex: 1, answer: null, dimmed: false })
  await act(async () => hold!.release())
  await settle()
  expect(preview).toMatchObject({ dimmed: true, answer: { kind: 'skip' } })
  expect(preview.model!.post!.title).toBe(`Item of ${B_URL}`)
})

test('Run test waits for an author being written', async () => {
  redesign = true
  await open('/auto-publish/7')
  await act(async () => {
    persist.pipeline.setPipeline(pipeline(7, { mappingDocument: { mappings: withAuthors([]) } as never }))
    persist.map.replaceMappings(withAuthors([]))
  })
  await settle()
  expect(button('Run test')!.disabled).toBe(false)
  holding('authors:7')
  await act(async () => step('Authors').click())
  await settle()
  await act(async () => assignAuthor([{ value: FEED7, refs: ['0xada'] }]))
  await settle()
  expect(button('Run test')!.disabled).toBe(true)
  await act(async () => hold!.release())
  await settle()
  expect(button('Run test')!.disabled).toBe(false)
})

test('focus follows a fix to its note and back to the test', async () => {
  redesign = true
  tested = () => ({ outcome: 'hold', reason: 'Missing html.', field: 'html', missing: ['html'] })
  await open('/auto-publish/7')
  await press('Run test')
  await press('Choose another source')
  expect(document.activeElement!.textContent).toContain('Would hold. Missing html.')
  await press('Back to the test')
  expect(document.activeElement!.textContent).toBe('1 would hold')
})

// --- the link back (0345) ---------------------------------------------------------

/** The link is asked for once the address has settled. */
const linkRead = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 700))))
const LINK_FIRST = 'Link feed7.example.com to your PermaPress page first'
const openLinked = async () => {
  linkOn = true
  await open('/auto-publish/7')
  await linkRead()
}

for (const layout of ['steps', 'one page'] as const) {
  test(`Turn on waits for the link, and opens once a check finds it (${layout})`, async () => {
    redesign = layout === 'steps'
    afterCheck = PASSED
    await openLinked()
    expect(button('Turn on')!.disabled).toBe(true)
    await press(LINK_FIRST)
    if (redesign) {
      expect(step('Feed').getAttribute('aria-current')).toBe('step')
      expect(step('Feed').textContent).toContain('· not linked yet')
    } else expect(document.activeElement).toBe(field())
    expect(button('Check')!.className).toContain('border-ink')

    await press('Check')
    expect(said()).toContain('Linked · feed7.example.com')
    expect(said()).toContain('Found on feed7.example.com/about')
    expect(button('Check')).toBeUndefined()
    expect(button(LINK_FIRST)).toBeUndefined()
    expect(button('Turn on')!.disabled).toBe(false)
    if (redesign) expect(step('Feed').textContent).toContain('· linked')
  })
}

test('with the flag off nothing is asked, drawn or held back', async () => {
  saved = { enabled: true, link: null }
  await open('/auto-publish/7')
  await linkRead()
  expect(asked.some((path) => path.startsWith('link:'))).toBe(false)
  expect(said()).not.toContain('PermaPress page')
  expect(said()).not.toContain('Linked')
})

test('a publication that isn’t published can’t be linked to, so Turn on waits for a save', async () => {
  linkOn = true
  writeFeedMapDraft(WALLET, 'a', {
    feedUrl: 'https://a.example.com/rss',
    mappings: [{ sourceId: 'rss-title', propertyName: 'title' }],
    publicationSeedUid: '',
    publicationLocalId: 'local-1',
  })
  await open('/auto-publish/draft/a')
  await linkRead()
  expect(said()).toContain('Choose a publication and save to see which pages count.')
  expect(asked.some((path) => path.startsWith('link:'))).toBe(false)
})

test('a refused Turn on reads the link again', async () => {
  link = PASSED
  await openLinked()
  expect(button('Turn on')!.disabled).toBe(false)
  link = { state: 'not_found', pages: ['https://feed7.example.com/'], passedAt: '2026-12-01T00:00:00Z' }
  await act(async () => persist.status.setError('feed7.example.com no longer links to your PermaPress page.'))
  await settle()
  expect(said()).toContain('feed7.example.com no longer links to your PermaPress page.')
  expect(said()).toContain('No link to your PermaPress page on feed7.example.com.')
  expect(button('Turn on')!.disabled).toBe(true)
})

test('a link that can’t be read says so, and leaves Turn on to the server', async () => {
  failing.add('link:https://feed7.example.com/rss')
  await openLinked()
  expect(said()).toContain('link:https://feed7.example.com/rss failed')
  expect(button('Turn on')!.disabled).toBe(false)
  failing.clear()
  await press('Read the link again')
  expect(button('Turn on')!.disabled).toBe(true)
})

for (const layout of ['steps', 'one page'] as const) {
  test(`a feed already on says by when it needs the link, until it has one (${layout})`, async () => {
    redesign = layout === 'steps'
    const requiredFrom = new Date(Date.now() + 20 * 86_400_000).toISOString()
    const notice = `Link feed7.example.com to your PermaPress page by ${new Date(requiredFrom).toLocaleDateString()}. After that, new items are held.`
    afterCheck = PASSED
    saved = { enabled: true, link: { id: 1, site: 'feed7.example.com', passed: false, requiredFrom } }
    await openLinked()
    expect(said()).toContain(notice)
    if (redesign) await act(async () => step('Feed').click())
    await press('Check')
    expect(said()).toContain('Linked · feed7.example.com')
    expect(said()).not.toContain(notice)
  })
}

test('support mode whose first load failed says so, not that it is still opening', async () => {
  support = { active: true, token: 's', session: null, records: null, refusal: null, loadFailed: true, noteRefusal: () => false }
  await open('/auto-publish/7')
  expect(said()).toContain('Couldn’t load the owner’s Auto-publish. Reload to try again.')
  expect(said()).not.toContain('Opening')
})

test('support sees the same hold', async () => {
  const session = { ownerAddress: WALLET, premium: true, canTurnOn: true, grantActive: true, canCreate: true }
  const records = { publications: titles, identities: [] }
  support = { active: true, token: 's', session, records, refusal: null, noteRefusal: () => null }
  await openLinked()
  expect(button('Turn on')!.disabled).toBe(true)
  expect(button(LINK_FIRST)).toBeDefined()
})

test('typing an address while an error shows doesn’t read a link for each keystroke', async () => {
  link = PASSED
  await openLinked()
  await act(async () => persist.status.setError('Couldn’t read the feed.'))
  await settle()
  asked.length = 0
  for (const url of ['https://o', 'https://other.ex', 'https://other.example.com/rss']) await type(url)
  await linkRead()
  expect(asked.filter((path) => path.startsWith('link:'))).toEqual([])
})

const chooseSample = async (title: string) => {
  await act(async () => host.querySelector<HTMLButtonElement>('#feed-sample')!.click())
  await act(async () => [...document.querySelectorAll<HTMLElement>('[cmdk-item]')].find((el) => el.textContent === title)!.click())
  await settle()
}
/**
 * Presses Preview on a row of the first item, which stays unanswered, then chooses the second.
 * `answers` begin once the sample has loaded, or loading it would answer Preview already.
 */
const leaveSlowPreview = async (resolve: 'extract' | 'file', answers: typeof probed = {}) => {
  moreItems = [B_URL]
  saved = {
    mappingDocument: {
      mappings: [{ sourceId: 'rss-guid', propertyName: resolve === 'extract' ? 'html' : 'featureImage', resolve }],
    } as never,
  }
  await open('/auto-publish/7')
  probed = answers
  holding(`probe:${FEED7}`)
  await press('Preview')
  await chooseSample(`Item of ${B_URL}`)
}
const landLate = async () => {
  await act(async () => hold!.release())
  await settle()
}

test('a failed Preview that lands after another item is chosen isn’t put on it', async () => {
  await leaveSlowPreview('extract')
  await landLate()
  expect(said()).not.toContain('Could not extract this URL.')
  expect(button('Retry')).toBeUndefined()
})

test('a file Preview that lands after another item is chosen isn’t shown under it', async () => {
  await leaveSlowPreview('file', { [FEED7]: { class: 'image', contentType: 'image/png', mediaProxyUrl: 'https://api.example.com/media/first' } })
  await landLate()
  expect(host.querySelector('img[src*="/media/first"]')).toBeNull()
  expect(said()).not.toContain('From the sample item')
})

test('a Preview that lands late doesn’t replace the next item’s', async () => {
  await leaveSlowPreview('extract', {
    [FEED7]: { class: 'html', extractHtml: '<p>First body</p>' },
    [B_URL]: { class: 'html', extractHtml: '<p>Second body</p>' },
  })
  await press('Preview')
  expect(samplePage).toMatchObject({ open: true, status: 'ready' })
  expect(samplePage.model!.storedHtml).toContain('Second body')
  await landLate()
  expect(samplePage.model!.storedHtml).toContain('Second body')
})

test('a Preview that lands after Run test doesn’t replace its plan', async () => {
  saved = { mappingDocument: { mappings: [{ sourceId: 'rss-guid', propertyName: 'html', resolve: 'extract' }] } as never }
  await open('/auto-publish/7')
  holding(`probe:${FEED7}`)
  await press('Preview')
  const plan = {} as Parameters<typeof persist.openTestPlan>[1]
  await act(async () => persist.openTestPlan({ storedHtml: '<p>Tested</p>' } as never, plan))
  await landLate()
  expect(samplePage).toMatchObject({ mode: 'test', view: 'plan', status: 'ready' })
  expect(samplePage.plan).toBe(plan)
})

test('a file Preview doesn’t stop a page Preview that is still loading', async () => {
  saved = {
    mappingDocument: {
      mappings: [
        { sourceId: 'rss-guid', propertyName: 'html', resolve: 'extract' },
        { sourceId: 'rss-guid', propertyName: 'featureImage', resolve: 'file' },
      ],
    } as never,
  }
  await open('/auto-publish/7')
  probed = { [FEED7]: { class: 'html', extractHtml: '<p>First body</p>' } }
  holding(`probe:${FEED7}`)
  const previews = () => [...host.querySelectorAll('button')].filter((b) => b.textContent === 'Preview')
  expect(previews()).toHaveLength(2)
  // The html row is above the image's.
  const [page, file] = previews()
  await act(async () => page!.click())
  await act(async () => file!.click())
  await landLate()
  expect(samplePage).toMatchObject({ open: true, status: 'ready' })
  expect(samplePage.model!.storedHtml).toContain('First body')
})

test('a row’s Preview error goes when another sample item is chosen', async () => {
  moreItems = [B_URL]
  saved = {
    mappingDocument: {
      mappings: [{ sourceId: 'rss-title', propertyName: 'title' }, { sourceId: 'rss-guid', propertyName: 'html', resolve: 'extract' }],
    } as never,
  }
  await open('/auto-publish/7')
  await press('Preview')
  expect(said()).toContain('Could not extract this URL.')
  expect(button('Retry')).toBeDefined()

  await chooseSample(`Item of ${B_URL}`)
  expect(host.querySelector('#feed-sample')!.textContent).toBe(`Item of ${B_URL}`)
  expect(said()).not.toContain('Could not extract this URL.')
  expect(button('Retry')).toBeUndefined()
  expect(button('Preview')).toBeDefined()
})

for (const { list, mappings, toast, confirm } of [
  {
    list: 'a saved list',
    mappings: withAuthors([]),
    toast: '1 draft identity named from the feed.',
    confirm: true,
  },
  {
    list: 'a list Save hasn’t made yet',
    mappings: [{ sourceId: 'rss-title', propertyName: 'title' }],
    toast: '1 draft identity named from the feed. Published when you Save.',
    confirm: false,
  },
]) {
  test(`accepting a joint name on ${list} says when its draft is published`, async () => {
    identities.owned = [{ ref: '0xada', name: 'Ada Reyes', published: true, seedUid: '0xada' }]
    moreItems = ['Ada Reyes and Bo Lind']
    saved = { mappingDocument: { mappings } as never }
    await open('/auto-publish/7')
    if (!confirm) {
      await act(async () => persist.map.replaceMappings(withAuthors([])))
      await settle()
    }
    await press('Assign both')
    expect(toasts).toEqual([toast])
    expect(said().includes('Confirm: Publish Bo Lind…')).toBe(confirm)
  })
}

// --- what outlives the layouts ----------------------------------------------------

/** The page draws "Checking subscription…" in place of either layout, then the layout again. */
const checkSubscription = async (meanwhile: () => Promise<void> = async () => {}) => {
  await setPremium({ loading: true })
  expect(said()).toContain('Checking subscription…')
  expect(host.querySelector('nav[aria-label="Sections"]')).toBeNull()
  await meanwhile()
  await setPremium({})
}
const currentTab = () => host.querySelector('nav[aria-label="Sections"] [aria-current="page"]')?.textContent

test('the tab, the chosen step and the Re-publish home outlive a subscription check', async () => {
  redesign = true
  migration = { id: 5, status: 'done' }
  await open('/auto-publish/7')
  await act(async () => step('Which items').click())
  await press('Items')
  await checkSubscription()
  expect(currentTab()).toBe('Items')
  await press('Setup')
  expect(currentStep()).toBe('when')

  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('nav[aria-label="Sections"] button')].at(-1)!.click())
  expect(republishTab.home).toBe('source')
  await act(async () => republishTab.onHome('publication'))
  await checkSubscription()
  expect(said()).toContain('republish tab')
  expect(republishTab.home).toBe('publication')
})

test('a typed address still loads when a subscription check comes between', async () => {
  redesign = true
  await open('/auto-publish/new')
  await type(TYPED)
  await checkSubscription(() => wait(900))
  expect(requests(`sample:${TYPED}`)).toBe(1)
  expect(page()).toMatchObject({ feedUrl: TYPED, sample: 1 })
})

test('a fix, its test and the edit since outlive a subscription check, which moves no focus', async () => {
  redesign = true
  moreItems = ['b']
  tested = (guid) => (guid === 'b' ? { outcome: 'hold', reason: 'Missing html.', field: 'html', missing: ['html'] } : {})
  await open('/auto-publish/7')
  await press('Run test')
  await act(async () => row('Item of b').click())
  await settle()
  await press('Choose another source')
  await edit()
  await checkSubscription()
  expect(currentStep()).toBe('shape')
  expect(said()).toContain('Would hold. Missing html.')
  expect(said()).toContain('Changed. Save, then run the test again to check it.')
  expect(document.activeElement).toBe(document.body)

  await press('Back to the test')
  expect(currentStep()).toBe('publish')
  expect(said()).toContain('Settings changed since this test')
  expect(preview.itemIndex).toBe(1)
  expect(document.activeElement!.textContent).toBe('Settings changed since this test')
})

test('a test goes on through a subscription check', async () => {
  redesign = true
  moreItems = ['b']
  await open('/auto-publish/7')
  holding('test:b')
  await press('Run test')
  await checkSubscription(landLate)
  expect(currentStep()).toBe('publish')
  expect(step('Publish').textContent).toContain('2 would publish')
})

test('unsaved edits on the one page outlive a subscription check', async () => {
  await open('/auto-publish/7')
  await edit()
  await type('https://other.example.com/rss')
  await checkSubscription()
  expect(field().value).toBe('https://other.example.com/rss')
  expect(mapped()).toEqual(['summary'])
})

// --- what each layout draws -------------------------------------------------------

test('the preview’s arrows go round the feed, and are absent over one item', async () => {
  redesign = true
  moreItems = ['b', 'c']
  await open('/auto-publish/7')
  expect(preview).toMatchObject({ itemIndex: 0, itemCount: 3, itemTitle: `Item of ${FEED7}` })
  await act(async () => preview.onPrev!())
  await settle()
  expect(preview).toMatchObject({ itemIndex: 2, itemTitle: 'Item of c' })
  await act(async () => preview.onNext!())
  await settle()
  expect(preview.itemIndex).toBe(0)

  moreItems = []
  await visit('/auto-publish/8')
  expect(preview).toMatchObject({ itemIndex: 0, itemCount: 1, onPrev: undefined, onNext: undefined })
})

test('over a Re-publish’s post the arrows go round its posts', async () => {
  await openFeedless()
  expect(preview).toMatchObject({ itemIndex: 0, itemCount: 2, itemTitle: 'Post 0', itemXml: null })
  await act(async () => preview.onPrev!())
  await settle()
  expect(preview).toMatchObject({ itemIndex: 1, itemTitle: 'Post 1' })
  await act(async () => preview.onNext!())
  await settle()
  expect(preview.itemIndex).toBe(0)
})

test('one page draws every section and no steps or tabs', async () => {
  failing.add(`sample:${FEED7}`)
  await open('/auto-publish/7')
  expect(said()).toContain('Load sample to restore the map.')
  failing.clear()
  await loadSample()
  await act(async () => persist.status.setError('Couldn’t read the feed.'))
  await settle()
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('Couldn’t read the feed.')
  expect([...host.querySelectorAll('[data-step], nav')]).toEqual([])
  for (const text of ['Feed', 'When', 'Publication', 'Map', 'Runs', 'Run of 7']) expect(said()).toContain(text)
  expect(host.querySelector('#feed-sample')).not.toBeNull()
})

test('Items says when nothing has come through, and repeats the page’s error', async () => {
  redesign = true
  await open('/auto-publish/new')
  await press('Items')
  expect(said()).toContain('Nothing has come through yet.')
  await act(async () => persist.status.setError('Couldn’t read the feed.'))
  await settle()
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('Couldn’t read the feed.')
})

const BOTH = 'Ada Reyes and Bo Lind'
for (const layout of ['steps', 'one page'] as const) {
  test(`Save’s confirm sends the records it lists, and can’t be cancelled while busy (${layout})`, async () => {
    redesign = layout === 'steps'
    const calls: unknown[] = []
    const records = [{ kind: 'publication', name: 'The Mag', seedLocalId: 'local-1' }] as never
    persisted = {
      confirmIntent: 'save',
      confirmCopyState: { needsConfirm: true, title: 'Publish The Mag…', body: [], confirmLabel: 'Publish', records },
      publishStepIndex: 2,
      cancelConfirm: () => void calls.push('cancel'),
      finishPersist: async (...args) => void calls.push(args),
    }
    await open('/auto-publish/7')
    expect(said()).toContain('Confirm: Publish The Mag…')
    expect(confirm.liveStepIndex).toBe(2)
    confirm.onConfirm()
    confirm.onCancel()
    expect(calls).toEqual([['save', records, true], 'cancel'])
    await act(async () => persist.status.setBusy(true))
    expect(confirm.busy).toBe(true)
    confirm.onCancel()
    expect(calls).toHaveLength(2)
  })

  test(`assigning a held name asks before it publishes the held item (${layout})`, async () => {
    redesign = layout === 'steps'
    identities.owned = [
      { ref: '0xada', name: 'Ada Reyes', published: true, seedUid: '0xada' },
      { ref: '0xbo', name: 'Bo Lind', published: true, seedUid: '0xbo' },
    ]
    moreItems = [BOTH]
    heldAuthor = BOTH
    saved = { enabled: true, mappingDocument: { mappings: withAuthors([]) } as never }
    await open('/auto-publish/7')
    if (redesign) {
      await act(async () => step('Authors').click())
      await act(async () => assignAuthor([{ value: BOTH, refs: ['0xada', '0xbo'] }]))
      await settle()
    } else await press('Assign both')
    const dialog = () => document.querySelector('[role="dialog"]')
    expect(dialog()!.textContent).toContain(`Publish the held item by ${BOTH}?`)
    await act(async () => [...dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Publish it')!.click())
    await settle()
    expect(asked).toContain(`release:7:${BOTH}`)
    expect(dialog()).toBeNull()
  })

  test(`a refusal leaves support a page it can read and not change (${layout})`, async () => {
    redesign = layout === 'steps'
    const session = { ownerAddress: WALLET, premium: true, canTurnOn: true, grantActive: true, canCreate: true }
    const records = { publications: titles, identities: [] }
    support = { active: true, token: 's', session, records, refusal: 'access_off', noteRefusal: () => null }
    await open('/auto-publish/7')
    expect(said()).toContain('0xada')
    if (redesign) await act(async () => step('Feed').click())
    expect(field().closest('fieldset')!.disabled).toBe(true)
    if (redesign) await press('Items')
    expect(said()).toContain('Run of 7')
    expect(host.querySelector('fieldset')!.disabled).toBe(true)
    // Deleting is the owner's alone.
    expect(host.querySelector('[aria-label*="More"]')).toBeNull()
  })
}
