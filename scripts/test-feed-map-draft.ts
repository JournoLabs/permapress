import assert from 'node:assert/strict'
import {
  clearFeedMapDraft,
  clearFeedMapDraftsForPipeline,
  feedMapDraftHasWork,
  feedMapDraftKey,
  listFeedMapDrafts,
  readFeedMapDraft,
  saveFirstFact,
  unsavedFeedMapParts,
  writeFeedMapDraft,
  type FeedMapSavedConfig,
} from '../packages/app/src/helpers/feedMapDraft'

const memory = new Map<string, string>()
const localStorageMock: Storage = {
  get length() {
    return memory.size
  },
  clear() {
    memory.clear()
  },
  getItem(key: string) {
    return memory.has(key) ? memory.get(key)! : null
  },
  key(index: number) {
    return [...memory.keys()][index] ?? null
  },
  removeItem(key: string) {
    memory.delete(key)
  },
  setItem(key: string, value: string) {
    memory.set(key, value)
  },
}
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: localStorageMock,
})

const wallet = '0xabc'
const localId = 'local_9'
const uid = '0xfeeduid'
const draftA = 'draft_a'
const draftB = 'draft_b'

memory.clear()
writeFeedMapDraft(wallet, draftA, { publicationLocalId: localId })
const created = readFeedMapDraft(wallet, draftA)
assert.equal(created?.draftId, draftA)
assert.equal(created?.publicationLocalId, localId)
assert.equal(feedMapDraftHasWork(created), true)
assert.equal(listFeedMapDrafts(wallet).length, 1)

writeFeedMapDraft(wallet, draftB, {
  publicationLocalId: localId,
  publicationSeedUid: uid,
  feedUrl: 'https://example.com/other.xml',
})
assert.equal(memory.has(feedMapDraftKey(wallet, draftA)), true)
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationLocalId, localId)
assert.equal(readFeedMapDraft(wallet, draftB)?.feedUrl, 'https://example.com/other.xml')
assert.equal(listFeedMapDrafts(wallet).length, 2)

writeFeedMapDraft(wallet, draftA, {
  publicationLocalId: localId,
  publicationSeedUid: uid,
  feedUrl: 'https://example.com/rss',
  publishWhen: {
    join: 'all',
    conditions: [{ field: 'rss-category', op: 'is', value: 'News' }],
  },
})
assert.equal(readFeedMapDraft(wallet, draftA)?.feedUrl, 'https://example.com/rss')
assert.deepEqual(readFeedMapDraft(wallet, draftA)?.publishWhen, {
  join: 'all',
  conditions: [{ field: 'rss-category', op: 'is', value: 'News' }],
})
assert.equal(readFeedMapDraft(wallet, draftB)?.feedUrl, 'https://example.com/other.xml')
assert.equal(listFeedMapDrafts(wallet).length, 2)

clearFeedMapDraft(wallet, draftA)
assert.equal(listFeedMapDrafts(wallet).length, 1)
clearFeedMapDraft(wallet, draftB)
assert.equal(listFeedMapDrafts(wallet).length, 0)

memory.clear()
writeFeedMapDraft(wallet, draftA, {
  publicationLocalId: localId,
  mappings: [
    { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
    {
      sourceId: 'rss-content',
      propertyName: 'html',
      resolve: 'assemble',
      assemble: { blocks: ['headline', 'dek', 'body'] },
    },
  ],
})
const deriveDraft = readFeedMapDraft(wallet, draftA)
assert.equal(deriveDraft?.mappings?.[0]?.resolve, 'derive')
assert.equal(deriveDraft?.mappings?.[0]?.sourceId, undefined)
assert.deepEqual(deriveDraft?.mappings?.[1]?.assemble?.blocks, ['headline', 'dek', 'body'])

memory.clear()
writeFeedMapDraft(wallet, localId, {
  publicationLocalId: localId,
  feedUrl: 'https://keep.example/rss',
  mappings: [{ propertyName: 'title', sourceId: 'rss-title' }],
})
writeFeedMapDraft(wallet, localId, { publicationLocalId: localId })
const merged = readFeedMapDraft(wallet, localId)
assert.equal(merged?.feedUrl, 'https://keep.example/rss')
assert.equal(merged?.mappings?.[0]?.propertyName, 'title')

// G07-01: a field left out keeps the stored value; '' or null clears it.
memory.clear()
writeFeedMapDraft(wallet, draftA, {
  publicationSeedUid: '0xpublished',
  publicationLocalId: 'local_published',
  feedUrl: 'https://example.com/feed.xml',
})
// Choosing or creating an unpublished publication replaces both ids.
writeFeedMapDraft(wallet, draftA, { publicationSeedUid: '', publicationLocalId: 'local_new' })
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationSeedUid, undefined)
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationLocalId, 'local_new')
assert.equal(readFeedMapDraft(wallet, draftA)?.feedUrl, 'https://example.com/feed.xml')
// Left out keeps.
writeFeedMapDraft(wallet, draftA, { publicationSeedUid: '0xlater' })
writeFeedMapDraft(wallet, draftA, { publicationLocalId: 'local_new' })
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationSeedUid, '0xlater')
// Clearing the feed URL clears it.
writeFeedMapDraft(wallet, draftA, { feedUrl: '' })
assert.equal(readFeedMapDraft(wallet, draftA)?.feedUrl, undefined)
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationSeedUid, '0xlater')
writeFeedMapDraft(wallet, draftA, { feedUrl: 'https://example.com/again.xml' })
writeFeedMapDraft(wallet, draftA, { feedUrl: null, publicationSeedUid: null })
assert.equal(readFeedMapDraft(wallet, draftA)?.feedUrl, undefined)
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationSeedUid, undefined)
assert.equal(readFeedMapDraft(wallet, draftA)?.publicationLocalId, 'local_new')

// Unsaved changes (0150): compare the page with what the server stored.
const saved: FeedMapSavedConfig = {
  feedUrl: 'https://fixtures.local.permapress.xyz/feeds/demo.xml',
  publicationSeedUid: '0xpub',
  mappings: [
    { sourceId: 'rss-title', propertyName: 'title' },
    // Server-normalized: derive-only slug gains its default spec.
    { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
    { sourceId: 'rss-content:encoded', propertyName: 'html', resolve: 'assemble', assemble: { blocks: ['body'] } },
  ],
  publishWhen: { join: 'all', conditions: [{ field: 'rss-category', op: 'is', value: 'news' }] },
}
const page: FeedMapSavedConfig = {
  feedUrl: ' https://fixtures.local.permapress.xyz/feeds/demo.xml ',
  publicationSeedUid: '0xpub',
  // Rows in another order, and the shapes the page sends before the server normalizes them.
  mappings: [
    { sourceId: 'rss-content:encoded', propertyName: 'html', resolve: 'assemble' },
    { propertyName: 'slug', resolve: 'derive' },
    { sourceId: 'rss-title', propertyName: 'title' },
  ],
  publishWhen: { join: 'all', conditions: [{ field: 'rss-category', op: 'is', value: 'news ' }] },
}
assert.deepEqual(unsavedFeedMapParts(page, saved), [])
assert.deepEqual(
  unsavedFeedMapParts(
    { ...page, mappings: [...page.mappings.slice(0, 2), { sourceId: 'rss-link', propertyName: 'title' }] },
    saved,
  ),
  ['the map'],
)
assert.deepEqual(
  unsavedFeedMapParts(
    {
      ...page,
      feedUrl: 'https://fixtures.local.permapress.xyz/feeds/other.xml',
      publishWhen: { join: 'any', conditions: page.publishWhen.conditions },
    },
    saved,
  ),
  ['the feed', 'When'],
)
assert.deepEqual(unsavedFeedMapParts({ ...page, publicationSeedUid: '0xother' }, saved), [
  'the publication',
])

// Assigning a name is not a map edit (0185): the authors entries never make the page unsaved.
{
  const authors = (entries: { value: string; refs: string[] }[]) => ({
    sourceId: 'rss-creator',
    propertyName: 'authors',
    resolve: 'lookup' as const,
    lookup: { entries },
  })
  assert.deepEqual(
    unsavedFeedMapParts(
      { ...page, mappings: [...page.mappings, authors([{ value: 'Priya Shah', refs: ['0xp'] }])] },
      { ...saved, mappings: [...saved.mappings, authors([])] },
    ),
    [],
  )
  // Its source still is.
  assert.deepEqual(
    unsavedFeedMapParts(
      { ...page, mappings: [...page.mappings, { ...authors([]), sourceId: 'rss-author' }] },
      { ...saved, mappings: [...saved.mappings, authors([])] },
    ),
    ['the map'],
  )
  // The 0184 choice is saved like When; an absent one is Hold.
  assert.deepEqual(
    unsavedFeedMapParts({ ...page, unassignedAuthor: { mode: 'name_only' } }, saved),
    ['the choice for unassigned names'],
  )
  assert.deepEqual(unsavedFeedMapParts({ ...page, unassignedAuthor: { mode: 'hold' } }, saved), [])
}

assert.equal(saveFirstFact([]), null)
assert.equal(saveFirstFact(null), 'Save first. Run test and Turn on use the saved map.')
assert.equal(
  saveFirstFact(['the map']),
  'Save first: the map has changed since the last save. Run test and Turn on use the saved map.',
)
assert.equal(
  saveFirstFact(['the feed', 'the map', 'When']),
  'Save first: the feed, the map and When have changed since the last save. Run test and Turn on use the saved map.',
)

// While on (0153): clean says why Run test waits; edits say Save pauses.
assert.match(saveFirstFact([], { enabled: true }) ?? '', /^Running the saved map\./)
assert.equal(
  saveFirstFact(['When'], { enabled: true }),
  'Save first: When has changed since the last save. Saving pauses Auto-publish until you Run test and Turn on again.',
)
assert.equal(saveFirstFact([], { enabled: false }), null)

{
  // A deleted pipeline's draft goes with it, or the list shows it again (0158).
  const wallet = '0xdeleted'
  writeFeedMapDraft(wallet, 'shadow', { feedUrl: 'https://example.com/a.xml', pipelineId: 12 })
  writeFeedMapDraft(wallet, 'other', { feedUrl: 'https://example.com/b.xml', pipelineId: 13 })
  clearFeedMapDraftsForPipeline(wallet, 12)
  assert.deepEqual(listFeedMapDrafts(wallet).map((draft) => draft.draftId), ['other'])
}

console.log('feed-map-draft: ok')
