import assert from 'node:assert/strict'
import {
  applyMapping,
  lookupKey,
  resolveLookup,
  type FieldMapping,
  type SourceNode,
} from '@seedprotocol/mapping'
import { parseMappings } from '../packages/app/src/helpers/feedMapDraft'
import {
  bylineOf,
  feedAuthorNames,
  lookupEntriesOf,
  lookupEntryFor,
  parseLookupBlock,
  parseLookupSplit,
  removeLookupEntry,
  suggestIdentityFor,
  suggestJointFor,
  swapLookupRefs,
  upsertLookupEntry,
} from '../packages/app/src/helpers/feedMapLookup'
import { POST_FEED_MAP_TARGETS } from '../packages/app/src/helpers/postFeedMapTargets'

const authors = POST_FEED_MAP_TARGETS.find((t) => t.name === 'authors')
assert.equal(authors?.dataType, 'List')
assert.equal(authors?.refValueType, 'Relation')
assert.equal(authors?.ref, 'Identity')

const sources: SourceNode[] = [
  {
    id: 'rss-author',
    kind: 'rssField',
    label: 'author',
    value: 'Mira Chen',
  },
]

const mapped: FieldMapping[] = [
  {
    sourceId: 'rss-author',
    propertyName: 'authors',
    resolve: 'lookup',
    lookup: { entries: [{ value: 'Mira Chen', refs: ['local_1'] }] },
  },
]

const bag = applyMapping(sources, mapped, POST_FEED_MAP_TARGETS)
assert.deepEqual(bag.authors, ['local_1'])

// Mapping 0.7.13 matches lookups in any case, so its sync apply no longer misses "mira chen".
assert.deepEqual(
  applyMapping([{ ...sources[0], value: 'mira  chen' }], mapped, POST_FEED_MAP_TARGETS).authors,
  ['local_1'],
)

const unmatched = applyMapping(
  [{ ...sources[0], value: 'Sam Ortiz' }],
  mapped,
  POST_FEED_MAP_TARGETS,
)
assert.equal(unmatched.authors, undefined)

const entries = upsertLookupEntry([], ' Mira Chen ', ['local_1'])
assert.deepEqual(entries, [{ value: 'Mira Chen', refs: ['local_1'] }])

const swapped = swapLookupRefs(mapped, new Map([['local_1', 'uid_abc']]))
assert.deepEqual(swapped[0]?.lookup?.entries, [{ value: 'Mira Chen', refs: ['uid_abc'] }])
assert.equal(swapLookupRefs(swapped, new Map([['local_1', 'uid_abc']])), swapped)

const parsed = parseLookupBlock({
  entries: [{ value: ' Mira Chen ', ref: ' local_1 ' }, { value: '', ref: 'x' }],
})
assert.deepEqual(parsed, { entries: [{ value: 'Mira Chen', refs: ['local_1'] }] })

const fromDraft = parseMappings([
  {
    sourceId: 'rss-author',
    propertyName: 'authors',
    resolve: 'lookup',
    lookup: { entries: [{ value: 'Mira Chen', ref: 'local_1' }] },
    split: { separators: ['&', 'bogus', 'and'] },
  },
])
// An older { value, ref } row reads as one ref; the draft keeps the edge's split (0245).
assert.deepEqual(fromDraft?.[0]?.lookup?.entries, [{ value: 'Mira Chen', refs: ['local_1'] }])
assert.deepEqual(fromDraft?.[0]?.split, { separators: ['and', '&'] })
assert.deepEqual(parseLookupSplit(undefined), [])

// 0244: one name credits several identities, in byline order, without repeats.
const joint = upsertLookupEntry([], 'Mira Chen and Tomás Reyes', ['mira', ' tomas ', 'mira', ''])
assert.deepEqual(joint, [{ value: 'Mira Chen and Tomás Reyes', refs: ['mira', 'tomas'] }])
assert.deepEqual(upsertLookupEntry(joint, 'mira chen and tomás reyes', []), [], 'no refs clears it')
assert.deepEqual(
  lookupEntriesOf({
    propertyName: 'authors',
    lookup: { entries: [{ value: 'Mira Chen and Tomás Reyes', refs: ['uid_1', 'uid_2'] }] },
  }),
  [{ value: 'Mira Chen and Tomás Reyes', refs: ['uid_1', 'uid_2'] }],
)
assert.deepEqual(
  swapLookupRefs(
    [{ sourceId: 'rss-author', propertyName: 'authors', resolve: 'lookup', lookup: { entries: joint } }],
    new Map([['tomas', 'uid_t']]),
  )[0]?.lookup?.entries,
  [{ value: 'Mira Chen and Tomás Reyes', refs: ['mira', 'uid_t'] }],
)
assert.equal(bylineOf(['A']), 'A')
assert.equal(bylineOf(['A', 'B']), 'A and B')
assert.equal(bylineOf(['A', 'B', 'C']), 'A, B and C')
assert.deepEqual(
  applyMapping(
    [{ ...sources[0], value: 'Mira Chen and Tomás Reyes' }],
    [{ sourceId: 'rss-author', propertyName: 'authors', resolve: 'lookup', lookup: { entries: joint } }],
    POST_FEED_MAP_TARGETS,
  ).authors,
  ['mira', 'tomas'],
)

// 0245: with split on, a name with no entry of its own is looked up by its parts.
const splitEdge: FieldMapping = {
  sourceId: 'rss-author',
  propertyName: 'authors',
  resolve: 'lookup',
  split: { separators: ['and', '&'] },
  lookup: {
    entries: [
      { value: 'Mira Chen', refs: ['mira'] },
      { value: 'Saltline Investigations and Co', refs: ['desk'] },
    ],
  },
}
assert.deepEqual(resolveLookup(splitEdge, 'Priya Shah & Mira Chen'), {
  refs: ['mira'],
  unmatched: ['Priya Shah'],
  split: true,
})
assert.deepEqual(resolveLookup(splitEdge, 'Saltline Investigations and Co').refs, ['desk'])
assert.deepEqual(resolveLookup(splitEdge, 'Anderson').unmatched, ['Anderson'])

// Joint suggestions: owned parts, the same people in another order, or a mix (0244).
const people = [
  { ref: 'mira', name: 'Mira Chen' },
  { ref: 'tomas', name: 'Tomás Reyes' },
  { ref: 'jide', name: 'Jide Okafor' },
]
const both = suggestJointFor('Mira Chen and Tomás Reyes', people, [])
assert.equal(both?.kind, 'owned')
assert.deepEqual(both?.parts.map((p) => p.identity?.ref), ['mira', 'tomas'])
const reorder = suggestJointFor('Tomás Reyes and Mira Chen', people, joint)
assert.equal(reorder?.kind, 'sameAs')
assert.deepEqual(reorder?.sameAs, { value: 'Mira Chen and Tomás Reyes', refs: ['tomas', 'mira'] })
const mixed = suggestJointFor('Hannah Lowe & J. Okafor', people, [])
assert.equal(mixed?.kind, 'mixed')
assert.deepEqual(mixed?.parts.map((p) => [p.part, p.identity?.ref]), [
  ['Hannah Lowe', undefined],
  ['J. Okafor', 'jide'],
])
assert.equal(suggestJointFor('Hannah Lowe & Priya Shah', people, []), undefined, 'nobody known')
assert.equal(suggestJointFor('Mira Chen', people, []), undefined, 'one person is 0183’s suggestion')

// 0183: one name is one key, whatever the case, spacing or composition. The API's author_key
// casefolds the same way, \u00df included.
assert.equal(lookupKey('  Mira   Chen '), lookupKey('mira chen'))
assert.equal(lookupKey('Tom\u00e1s Reyes'), lookupKey('Toma\u0301s REYES'))
assert.equal(lookupKey('Wei\u00df'), lookupKey('WEISS'))
assert.notEqual(lookupKey('J. Okafor'), lookupKey('Jide Okafor'))
const one = upsertLookupEntry([{ value: 'Mira Chen', refs: ['a'] }], 'mira  chen', ['b'])
assert.deepEqual(one, [{ value: 'mira chen', refs: ['b'] }])
assert.deepEqual(lookupEntryFor(one, 'MIRA CHEN')?.refs, ['b'])
assert.deepEqual(removeLookupEntry(one, 'Mira Chen'), [])

// Every name across the feed, newest item first, counted.
const item = (name: string): SourceNode[] => [
  { id: 'rss-creator', kind: 'rssField', label: 'creator', value: name },
]
const names = feedAuthorNames(
  [item('Mira Chen'), item('Tomás Reyes'), item('mira chen'), item(''), item('J. Okafor')],
  'rss-creator',
)
assert.deepEqual(
  names.map((n) => [n.value, n.items, n.newestIndex]),
  [
    ['Mira Chen', 2, 0],
    ['Tomás Reyes', 1, 1],
    ['J. Okafor', 1, 4],
  ],
)
assert.deepEqual(feedAuthorNames([item('Mira Chen')], undefined), [])

// A resemblance is a suggestion: same name ignoring case and accents, or initial + surname.
const owned = [{ name: 'Jide Okafor' }, { name: 'Tomas Reyes' }, { name: 'Saltline Staff' }]
assert.equal(suggestIdentityFor('J. Okafor', owned)?.name, 'Jide Okafor')
assert.equal(suggestIdentityFor('TOMÁS REYES', owned)?.name, 'Tomas Reyes')
assert.equal(suggestIdentityFor('Hannah Lowe', owned), undefined)
assert.equal(
  suggestIdentityFor('J. Okafor', [...owned, { name: 'Joy Okafor' }]),
  undefined,
  'two people could be J. Okafor, so neither is suggested',
)

console.log('feed-map-lookup: ok')
