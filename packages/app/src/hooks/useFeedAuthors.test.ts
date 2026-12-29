// The authors lookup and the map around it, against the real runs engine: what is written at once
// on a saved feed, what waits for Save, and that no identity reaches the API by its local id.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createLockTable, createRuns } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import type { FieldMapping, LookupEntry } from '@seedprotocol/mapping'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import type { MapDraftWrite } from '~/hooks/useFeedMapDraft'
import type { FeedMapCloseDeps } from '~/services/feedMapClose/feedMapCloseRun'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  DOMParser: dom.window.DOMParser,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { createFeedMapCloseRun } = await import('~/services/feedMapClose/feedMapCloseRun')
const { createFeedMapAuthorsRun } = await import('~/services/feedMapClose/feedMapAuthorsRun')

const TITLE: FieldMapping = { sourceId: 'rss-title', propertyName: 'title' }
const lookup = (sourceId: string, entries: LookupEntry[] = []): FieldMapping => ({
  sourceId,
  propertyName: 'authors',
  resolve: 'lookup',
  lookup: { entries },
})
const ADA: LookupEntry = { value: 'Ada', refs: ['0xada'] }
const GRACE: LookupEntry = { value: 'Grace', refs: ['grace-local'] }
const BEA: LookupEntry = { value: 'Bea', refs: ['0xbea'] }

/** What reached the API or the chain, in order. */
const published: string[] = []
const authorsPuts: LookupEntry[][] = []
type Saved = Parameters<FeedMapCloseDeps['savePipeline']>[2]
const saves: Saved[] = []
let refuseSave: string | null = null
const pipelineOf = (mappings: FieldMapping[], over: Partial<FeedPipelineResponse> = {}) =>
  ({
    id: 9,
    feedUrl: 'https://example.com/rss',
    publicationSeedUid: '0xpub',
    mappingDocument: { version: 1, sourceKind: 'rss', mappings },
    unassignedAuthor: 'hold',
    enabled: true,
    ...over,
  }) as unknown as FeedPipelineResponse
const deps = {
  publishState: async () => ({ process: 'none' as const }),
  retryPublish: () => {},
  restoreGaveUp: () => false,
  publishRecord: async (record: { seedLocalId: string }) => {
    published.push(record.seedLocalId)
    const seedUid = `0x${record.seedLocalId}`
    rows = rows.map((row) => (row.seedLocalId === record.seedLocalId ? { ...row, seedUid } : row))
    return { seedUid }
  },
  sleep: async () => {},
}
const engine = () =>
  createRuns({
    store: memoryStore(),
    definitions: [
      createFeedMapCloseRun({
        ...deps,
        enroll: async () => {},
        savePipeline: async (_token, _input, write) => {
          saves.push(write)
          if (refuseSave) throw new Error(refuseSave)
          return pipelineOf(write.mappingDocument.mappings, { enabled: write.enabled })
        },
        clearDraft: () => {},
      }),
      createFeedMapAuthorsRun({ ...deps, writeAuthors: async (_t, _id, entries) => putAuthors(entries) }),
    ],
    resources: { seed: () => true, session: () => 'token', wallet: () => ({ address: '0xabc' }) },
    bus: null,
    locks: createLockTable().locksFor('tab'),
  })
/** The server's rule: a document with no authors lookup refuses the entries. */
const putAuthors = (entries: LookupEntry[]) => {
  authorsPuts.push(entries)
  const mappings = pipeline!.mappingDocument.mappings
  if (!mappings.some((row) => row.propertyName === 'authors' && row.resolve === 'lookup')) {
    throw new Error('This map has no authors lookup.')
  }
  return pipelineOf(
    mappings.map((row) => (row.propertyName === 'authors' ? { ...row, lookup: { entries } } : row)),
    { enabled: pipeline!.enabled },
  )
}
let live = engine()
const runs = new Proxy({} as typeof live, {
  get: (_t, key) => {
    const value = Reflect.get(live, key)
    return typeof value === 'function' ? value.bind(live) : value
  },
})
mock.module('~/services/runs/appRuns', () => ({ runs }))
const { useRuns } = await import('durable-runs/react')
mock.module('durable-runs/react', () => ({
  useRuns: (_runs: unknown, filter: Parameters<typeof useRuns>[1]) => useRuns(live, filter),
}))
const api = await import('~/helpers/autoPublishApi')
mock.module('~/helpers/autoPublishApi', () => ({
  ...api,
  putFeedAuthors: async (_t: string, _id: number, entries: LookupEntry[]) => ({ pipeline: putAuthors(entries) }),
  fetchFeedRuns: async () => [],
}))
const madeNow = new Map<string, { displayName: string; keptFor?: string }>()
const creating = await import('~/helpers/createIdentity')
mock.module('~/helpers/createIdentity', () => ({ ...creating, madeIdentity: (ref: string) => madeNow.get(ref) }))
mock.module('~/hooks/useRecordPublishStep', () => ({ useRecordPublishStep: () => ({ label: null, index: 0 }) }))
mock.module('~/components/Feed/AuthorsSection', () => ({ default: () => null }))
mock.module('~/components/Feed/IdentityLookup', () => ({ default: () => null }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useFeedAuthors } = await import('./useFeedAuthors')
const { useFeedMapDraft } = await import('./useFeedMapDraft')
const { useFeedMapPersist } = await import('./useFeedMapPersist')

let rows: { seedLocalId: string; seedUid?: string; displayName: string; keptFor?: string }[] = []
let publication: { ref: string; name: string } | null | undefined
let pipeline: FeedPipelineResponse | null = null
let held: string[] = []
let error: string | null = null
const drafts: (MapDraftWrite | undefined)[] = []
let map: ReturnType<typeof useFeedMapDraft>
let authors: ReturnType<typeof useFeedAuthors>
let persist: ReturnType<typeof useFeedMapPersist>
const noop = () => undefined
const setError = (next: string | null) => void (error = next)
const setPipeline = (next: FeedPipelineResponse | null) => void (pipeline = next)
const persistDraft = (next?: MapDraftWrite) => void drafts.push(next)
const NO_SOURCES: never[] = []

const Harness = () => {
  const shown = rows as never
  map = useFeedMapDraft({ sources: NO_SOURCES, identityRows: shown, persistDraft, setStatusNote: noop })
  persist = useFeedMapPersist({
    ensureSession: async () => 'token',
    status: { setBusy: noop, setRunLive: noop, setStatusNote: noop, setError },
    sample: { feedUrl: 'https://example.com/rss', sources: [], feedItems: [], feedXml: '', sampleIndex: 0, keepMapFor: noop },
    map,
    publication: {
      setPublicationSeedUid: noop,
      publicationSeedUid: '0xpub',
      publicationLocalId: '',
      publicationRows: [],
      displayName: 'The Paper',
      nameForWrite: 'The Paper',
      named: true,
    },
    identityRows: shown,
    pipeline: { pipeline, setPipeline, refreshAutomation: noop },
    setRuns: noop,
    openTestPlan: noop,
    supportToken: null,
    draftId: 'draft',
    walletLower: '0xabc',
    onSaved: noop,
  } as never)
  authors = useFeedAuthors({
    ensureSession: async () => 'token',
    mayPublish: true,
    status: { busy: false, setRunLive: noop, setError },
    map,
    sample: { feedItems: [], sources: [] },
    pipeline,
    setPipeline,
    runs: held.map((name, id) => ({ id, status: 'held', heldAuthor: name })) as never,
    setRuns: noop,
    identityRows: shown,
    ownedIdentities: rows.map((row) => ({
      ref: row.seedUid ?? row.seedLocalId,
      name: row.displayName,
      published: Boolean(row.seedUid),
      seedLocalId: row.seedLocalId,
      seedUid: row.seedUid,
      keptFor: row.keptFor,
    })),
    publication,
  })
  return null
}

let root: ReturnType<typeof createRoot>
const settle = async () => {
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))))
  await act(async () => root.render(React.createElement(Harness)))
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))))
}
/** The page with this saved, and `screen` as its unsaved map. */
const open = async (saved: FieldMapping[] | null, screen: FieldMapping[]) => {
  pipeline = saved && pipelineOf(saved)
  await act(async () => root.render(React.createElement(Harness)))
  await act(async () => map.replaceMappings(screen))
  await settle()
}
const assign = async (name: string, refs: string[]) => {
  await act(async () => authors.assignHeldAuthor(name, refs))
  await settle()
}
const save = async () => {
  await act(async () => persist.requestPersist('save', null))
  await settle()
}
const confirm = async () => {
  await act(async () => persist.finishPersist('save', persist.confirmCopyState!.records, true))
  await settle()
}
const unsaved = () => map.unsavedAgainst(pipeline!, { feedUrl: 'https://example.com/rss', publicationSeedUid: '0xpub' })
const screenEntries = () =>
  map.mappings.find((row) => row.propertyName === 'authors')?.lookup?.entries as LookupEntry[] | undefined

beforeEach(() => {
  live = engine()
  rows = [
    { seedLocalId: 'ada-local', seedUid: '0xada', displayName: 'Ada' },
    { seedLocalId: 'grace-local', displayName: 'Grace' },
  ]
  held = []
  publication = undefined
  error = refuseSave = pipeline = null
  published.length = authorsPuts.length = saves.length = drafts.length = 0
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  live.close()
})

test('a draft identity picked before the lookup is saved waits for Save, which publishes and sends it', async () => {
  held = ['Grace']
  await open([TITLE], [TITLE, lookup('rss-creator')])
  await assign('Grace', ['grace-local'])
  expect(authors.authorPublish).toBeNull()
  expect(published).toEqual([])
  expect(authorsPuts).toEqual([])
  expect(error).toBeNull()
  expect(screenEntries()).toEqual([GRACE])
  expect(unsaved()).toEqual(['the map'])

  await save()
  expect(persist.confirmCopyState?.records.map((record) => record.seedLocalId)).toEqual(['grace-local'])
  await confirm()
  expect(published).toEqual(['grace-local'])
  expect(saves.at(-1)!.mappingDocument.mappings).toContainEqual(
    lookup('rss-creator', [{ value: 'Grace', refs: ['0xgrace-local'] }]),
  )
  expect(unsaved()).toEqual([])
})

test('a published identity picked before the lookup is saved stays on the page, and releases nothing', async () => {
  held = ['Ada']
  await open([TITLE], [TITLE, lookup('rss-creator')])
  await assign('Ada', ['0xada'])
  expect(authorsPuts).toEqual([])
  expect(error).toBeNull()
  expect(screenEntries()).toEqual([ADA])
  expect(authors.releaseAsk).toBeNull()
  // Try again would hold it again: the server doesn't have the name yet.
  expect(authors.isAuthorAssigned('Ada')).toBe(false)
})

test('a saved authors source that isn’t a lookup waits for Save too', async () => {
  await open([TITLE, { sourceId: 'rss-creator', propertyName: 'authors' }], [TITLE, lookup('rss-creator')])
  await assign('Ada', ['0xada'])
  expect(authorsPuts).toEqual([])
  expect(unsaved()).toEqual(['the map'])
})

test('assigning a held name with no lookup anywhere says what to do', async () => {
  held = ['Ada']
  await open([TITLE], [TITLE])
  await assign('Ada', ['0xada'])
  expect(authorsPuts).toEqual([])
  expect(error).toBe('Map a source to authors first, then assign names.')
})

test('a saved lookup is written at once, and asks about what it answers', async () => {
  held = ['Ada']
  const saved = [TITLE, lookup('rss-creator', [BEA])]
  await open(saved, saved)
  await assign('Ada', ['0xada'])
  expect(authorsPuts).toEqual([[BEA, ADA]])
  expect(authors.releaseAsk?.names.map((name) => name.value)).toEqual(['Ada'])
  expect(authors.isAuthorAssigned('Ada')).toBe(true)
  expect(unsaved()).toEqual([])
})

test('a saved lookup whose source is changed on the page still takes entries at once, and keeps the rest', async () => {
  // The mapper carries the entries to the new source.
  await open([TITLE, lookup('rss-creator', [BEA])], [TITLE, lookup('rss-author', [BEA])])
  await assign('Grace', ['grace-local'])
  expect(authors.authorPublish?.copy.records.map((record) => record.seedLocalId)).toEqual(['grace-local'])
  await act(async () => authors.confirmAuthorPublish())
  await settle()
  expect(authorsPuts).toEqual([[BEA, { value: 'Grace', refs: ['0xgrace-local'] }]])
  // The source is still the author's to save.
  expect(map.mappings.find((row) => row.propertyName === 'authors')?.sourceId).toBe('rss-author')
  expect(unsaved()).toEqual(['the map'])
})

test('names saved on the feed survive an assignment from a page whose unsaved map dropped them', async () => {
  // The authors row removed and mapped again to another source starts with no entries.
  await open([TITLE, lookup('rss-creator', [BEA])], [TITLE, lookup('rss-author')])
  await assign('Ada', ['0xada'])
  expect(authorsPuts).toEqual([[BEA, ADA]])
  expect(screenEntries()).toEqual([BEA, ADA])
})

test('clearing a saved name clears it on the server', async () => {
  const saved = [TITLE, lookup('rss-creator', [BEA, ADA])]
  await open(saved, saved)
  await assign('Bea', [])
  expect(authorsPuts).toEqual([[ADA]])
})

const AS_GRACE = { mode: 'as_identity' as const, ref: 'grace-local', name: 'Grace' }
const AS_GRACE_UID = { ...AS_GRACE, ref: '0xgrace-local' }

test('an identity for unassigned names published elsewhere is kept and saved by its uid', async () => {
  await open(null, [TITLE])
  await act(async () => map.handleUnassignedAuthor(AS_GRACE))
  rows = rows.map((row) => ({ ...row, seedUid: row.seedUid ?? `0x${row.seedLocalId}` }))
  await settle()
  expect(map.unassignedAuthor).toEqual(AS_GRACE_UID)
  expect(drafts.at(-1)?.unassignedAuthor).toEqual(AS_GRACE_UID)
  await save()
  expect(published).toEqual([])
  expect(saves.map((write) => write.unassignedAuthor)).toEqual([AS_GRACE_UID])
})

test('a first Save that published the identity and then failed saves its uid the next time', async () => {
  await open(null, [TITLE])
  await act(async () => map.handleUnassignedAuthor(AS_GRACE))
  await settle()
  refuseSave = 'The server is away.'
  await save()
  await confirm()
  expect(persist.confirmRun?.state).toBe('failed')
  await act(async () => persist.cancelConfirm())
  await settle()
  refuseSave = null
  await save()
  expect(published).toEqual(['grace-local'])
  expect(saves.map((write) => write.unassignedAuthor)).toEqual([AS_GRACE_UID, AS_GRACE_UID])
})

test('an identity for unassigned names that this device can’t find is never sent by its local id', async () => {
  await open(null, [TITLE])
  await act(async () => map.handleUnassignedAuthor({ mode: 'as_identity', ref: 'gone-local', name: 'Lin' }))
  await settle()
  await save()
  expect(saves).toEqual([])
  expect(error).toBe('Couldn’t find Lin to publish unassigned names as. Choose an identity again.')
})

test('a feed saved with a local id isn’t edited because its ref was swapped', async () => {
  const saved = pipelineOf([TITLE], {
    unassignedAuthor: 'as_identity',
    unassignedAuthorRef: 'ada-local',
    unassignedAuthorName: 'Ada',
  })
  await open([TITLE], [TITLE])
  pipeline = saved
  await act(async () => map.setUnassignedAuthor({ mode: 'as_identity', ref: 'ada-local', name: 'Ada' }))
  await settle()
  expect(map.unassignedAuthor.ref).toBe('0xada')
  expect(unsaved()).toEqual([])
})

test('a stand-in on a saved feed is kept by the feed’s publication, and the confirm says so', async () => {
  publication = { ref: '0xother', name: 'Not Saved Yet' }
  rows = [...rows, { seedLocalId: 'jane-local', displayName: 'Jane', keptFor: '0xpub' }]
  const saved = [TITLE, lookup('rss-creator', [BEA])]
  await open(saved, saved)
  expect(authors.keeper?.ref).toBe('0xpub')
  await assign('Jane', ['jane-local'])
  expect(authors.authorPublish?.copy.records).toMatchObject([{ name: 'Jane', standIn: true }])
  expect(authors.authorPublish?.copy.body[0]).toStartWith('A kept byline: an identity this feed’s publication keeps for Jane.')
})

test('a feed not saved yet has the page’s publication keep one; with none chosen, nobody does', async () => {
  publication = { ref: 'pub-local', name: 'The Paper' }
  await open(null, [TITLE, lookup('rss-creator')])
  expect(authors.keeper).toEqual(publication)
  publication = null
  await settle()
  expect(authors.keeper).toBeNull()
})

test('while stand-ins are off there is no keeper, on a saved feed either', async () => {
  const saved = [TITLE, lookup('rss-creator', [BEA])]
  await open(saved, saved)
  expect(authors.keeper).toBeUndefined()
})

test('a stand-in made by the press is confirmed as one before the list shows it', async () => {
  publication = { ref: '0xpub', name: 'The Paper' }
  madeNow.set('jane-local', { displayName: 'Jane', keptFor: '0xpub' })
  madeNow.set('kim-local', { displayName: 'Kim' })
  const saved = [TITLE, lookup('rss-creator', [BEA])]
  await open(saved, saved)
  await assign('Jane and Ada', ['jane-local', '0xada'])
  expect(authors.authorPublish?.copy.records).toMatchObject([{ name: 'Jane', standIn: true }])
  expect(authors.authorPublish?.copy.body[0]).toStartWith('A kept byline:')
  await act(async () => authors.cancelAuthorPublish?.())
  await assign('Kim', ['kim-local'])
  expect(authors.authorPublish?.copy.records.find((record) => record.name === 'Kim')?.standIn).toBeUndefined()
})
