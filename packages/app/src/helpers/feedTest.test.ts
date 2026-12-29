import { describe, expect, test } from 'bun:test'
import type { FeedMapSavedConfig } from './feedMapDraft'
import type { PublishWhen } from './feedMapWhen'
import {
  answerLine,
  feedItemKey,
  feedItemRef,
  fixFor,
  fixNoteLine,
  indexOfItem,
  pickTestItems,
  previewLine,
  sameTestSettings,
  skipReason,
  staleAdvice,
  testHeading,
  testOrder,
  testTotals,
  type FeedTest,
  type FeedTestAnswer,
  type FeedTestRow,
} from './feedTest'

const node = (id: string, value: string) => ({ id: `rss-${id}`, kind: 'rssField' as const, label: id, value })
const item = (guid: string, title = guid) => [node('title', title), node('guid', guid)]
const nine = Array.from({ length: 9 }, (_, i) => item(`g${i}`))

const answer = (over: Partial<FeedTestAnswer> = {}): FeedTestAnswer => ({
  outcome: 'publish', reason: null, field: null, unmet: null, heldAuthor: null, bag: {}, missing: [], skipReason: null, ...over,
})
const HELD = answer({ outcome: 'hold', reason: 'Nobody is assigned to Sam Okafor.', field: 'authors', heldAuthor: 'Sam Okafor' })
const SKIPPED = answer({ outcome: 'skip', unmet: [0], skipReason: 'Doesn’t meet “category is not Links”.' })
const FAILED = answer({ outcome: 'fail', reason: 'Could not extract this URL.' })
const row = (i: number, a: FeedTestAnswer | null, state: FeedTestRow['state'] = a ? 'done' : 'waiting'): FeedTestRow => ({
  item: { key: `g${i}`, index: i, title: `g${i}`, ref: { guid: `g${i}` }, sources: nine[i]! }, state, answer: a,
})

describe('which items', () => {
  test('the ref is the guid, id and link the item has', () => {
    expect(feedItemRef([node('guid', ' g '), node('id', ''), node('link', 'https://example.com/a')])).toEqual({
      guid: 'g', link: 'https://example.com/a',
    })
  })
  test('the key is ingest’s: guid, else id, else link', () => {
    expect(feedItemKey([node('link', 'l'), node('id', 'i'), node('guid', ' g ')], 3)).toBe('g')
    expect(feedItemKey([node('link', 'l'), node('id', 'i')], 3)).toBe('i')
    expect(feedItemKey([node('link', 'l'), node('guid', ' ')], 3)).toBe('l')
    expect(feedItemKey([node('title', 'T')], 3)).toStartWith('#3')
  })
  test('a guid with attributes and no text is passed over, as ingest does', () => {
    const bare = '{"$":{"isPermaLink":"false"}}'
    expect(feedItemKey([node('guid', bare), node('link', 'l')], 0)).toBe('l')
    expect(feedItemKey([node('guid', '{not json'), node('link', 'l')], 0)).toBe('{not json')
  })
  const indexes = (items: ReturnType<typeof item>[], preview: number) => pickTestItems(items, preview).map((i) => i.index)
  test('the previewed item and the newest others, up to five, in the feed’s order', () => {
    expect(indexes(nine, 0)).toEqual([0, 1, 2, 3, 4])
    expect(indexes(nine, 7)).toEqual([0, 1, 2, 3, 7])
    expect(indexes(nine, 2)).toEqual([0, 1, 2, 3, 4])
    expect(indexes([item('a')], 0)).toEqual([0])
    expect(indexes([], 0)).toEqual([])
  })
  test('entries that share a key are one item, at the previewed index', () => {
    const shared = [item('a'), item('b'), item('b'), item('c')]
    expect(indexes(shared, 2)).toEqual([0, 2, 3])
    expect(indexes(shared, 0)).toEqual([0, 1, 3])
  })
  test('the previewed item is tested first', () => {
    expect(testOrder(pickTestItems(nine, 7), 'g7').map((i) => i.index)).toEqual([7, 0, 1, 2, 3])
  })
  test('an item is found by key after the feed moved, and by its index among entries that share one', () => {
    const { item: wanted } = row(1, null)
    expect(indexOfItem([item('new'), ...nine], wanted)).toBe(2)
    expect(indexOfItem([item('x')], wanted)).toBe(-1)
    expect(indexOfItem([item('g1'), item('g1')], wanted)).toBe(1)
  })
})

describe('the words', () => {
  test('testTotals', () => {
    expect(testTotals([row(0, answer()), row(1, HELD), row(2, SKIPPED), row(3, answer()), row(4, HELD)])).toBe(
      '2 would publish · 2 would hold · 1 would skip',
    )
    expect(testTotals([0, 1, 2, 3, 4].map((i) => row(i, answer())))).toBe('All 5 would publish')
    expect(testTotals([row(0, FAILED)])).toBe('1 would fail')
    expect(testTotals([row(0, answer())])).toBe('1 would publish')
  })
  const settings = { page: {} as FeedMapSavedConfig, saved: {} as FeedMapSavedConfig }
  const running: FeedTest = {
    settings, running: true, total: 5, problem: null,
    rows: [row(0, answer()), row(1, HELD), row(2, null, 'testing'), row(3, null), row(4, null)],
  }
  test('testHeading', () => {
    expect(testHeading(running)).toBe('Tested 2 of 5')
    expect(testHeading({ ...running, running: false, rows: running.rows.slice(0, 2) })).toBe('Tested 2 of 5')
    expect(testHeading({ ...running, running: false, total: 2, rows: running.rows.slice(0, 2) })).toBe(
      '1 would publish · 1 would hold',
    )
  })
  test('skipReason', () => {
    const when: PublishWhen = {
      join: 'all',
      conditions: [{ field: 'rss-category', op: 'is-not', value: 'Links' }, { field: 'rss-title', op: 'not-empty' }],
    }
    expect(skipReason(when, [0], [])).toBe('Doesn’t meet “category is not Links”.')
    expect(skipReason(when, [0, 1], [])).toBe('Doesn’t meet “category is not Links or title is not empty”.')
    expect(skipReason(when, [7], [])).toBe('Which items leaves it out.')
  })
  test('answerLine', () => {
    expect(answerLine(HELD)).toBe('Would hold. Nobody is assigned to Sam Okafor.')
    expect(answerLine(SKIPPED)).toBe('Would skip. Doesn’t meet “category is not Links”.')
    expect(answerLine(FAILED)).toBe('Would fail. Could not extract this URL.')
  })
  test('previewLine', () => {
    const at = (key: string, stale = false) => previewLine(running, key, stale)
    expect(at('g0')).toBe('Would publish as shown here.')
    expect(previewLine({ ...running, rows: [row(0, answer({ newStandIns: ['Jane Doe'] }))] }, 'g0', false)).toBe(
      'Would publish as shown here. Under a new kept byline: Jane Doe.',
    )
    expect(at('g1')).toBe('Would hold. Nobody is assigned to Sam Okafor.')
    expect(at('g2')).toBe('Testing this item…')
    expect(at('g3')).toBe('Waiting to be tested')
    expect(at('g8')).toBe('Not in this test. Run test again to include this item.')
    expect(at('g0', true)).toBeNull()
    expect(previewLine(null, 'g0', false)).toBeNull()
    expect(previewLine({ ...running, running: false, rows: [], problem: { ran: false, reason: 'x' } }, 'g0', false)).toBeNull()
  })
  test('fixFor', () => {
    expect(fixFor(HELD)).toEqual({ step: 'authors', label: 'Decide who this is', author: 'Sam Okafor' })
    expect(fixFor(answer({ outcome: 'hold', reason: 'Missing html.', field: 'html' }))).toEqual({
      step: 'shape', label: 'Choose another source', field: 'html',
    })
    expect(fixFor(SKIPPED)).toEqual({ step: 'when', label: 'Open Which items' })
    expect(fixFor(answer())).toBeNull()
    expect(fixFor(FAILED)).toBeNull()
  })
  test('what is left to do', () => {
    expect(staleAdvice(false)).toBe('Save, then run the test again.')
    expect(staleAdvice(true)).toBe('Run the test again to check them.')
    expect(fixNoteLine({ changed: false, saved: true })).toBeNull()
    expect(fixNoteLine({ changed: true, saved: false })).toBe('Changed. Save, then run the test again to check it.')
    expect(fixNoteLine({ changed: true, saved: true })).toBe('Changed. Run the test again to check it.')
  })
})

describe('out of date', () => {
  const base: FeedMapSavedConfig = {
    feedUrl: 'https://example.com/rss',
    publicationSeedUid: '0xpub',
    mappings: [
      { propertyName: 'authors', sourceId: 'rss-creator', resolve: 'lookup', lookup: { entries: [{ value: 'Sam', refs: ['l1'] }] } },
    ],
    publishWhen: { join: 'all', conditions: [] },
    unassignedAuthor: { mode: 'as_identity', ref: 'l2', name: 'Desk' },
  }
  const none = new Map<string, string>()
  const now = { page: base, saved: base }
  test('an edit to the page, or a new save, dates it; undoing it doesn’t', () => {
    const edited = { ...base, feedUrl: 'https://example.com/other' }
    expect(sameTestSettings(now, { page: edited, saved: base }, none)).toBe(false)
    expect(sameTestSettings(now, { page: base, saved: edited }, none)).toBe(false)
    expect(sameTestSettings(now, { page: { ...base, feedUrl: ' https://example.com/rss ' }, saved: base }, none)).toBe(true)
  })
  test('a local id becoming the uid it was published as isn’t an edit', () => {
    const swaps = new Map([['l1', '0x1'], ['l2', '0x2']])
    const published: FeedMapSavedConfig = {
      ...base,
      mappings: [{ ...base.mappings[0]!, lookup: { entries: [{ value: 'Sam', refs: ['0x1'] }] } }],
      unassignedAuthor: { mode: 'as_identity', ref: '0x2', name: 'Desk' },
    }
    expect(sameTestSettings(now, { page: published, saved: published }, swaps)).toBe(true)
    expect(sameTestSettings(now, { page: published, saved: published }, none)).toBe(false)
  })
})
