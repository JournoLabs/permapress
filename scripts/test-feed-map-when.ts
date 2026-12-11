import assert from 'node:assert/strict'
import type { SourceNode } from '@seedprotocol/mapping'
import {
  blankWhenCondition,
  conditionMatches,
  emptyPublishWhen,
  isWhenActive,
  itemMatchesWhen,
  originWhenFields,
  parsePublishWhen,
  whenSentence,
  whenSampleFact,
  type PublishWhen,
} from '../packages/app/src/helpers/feedMapWhen'

const news: SourceNode[] = [
  { id: 'rss-category', kind: 'rssField', label: 'category', value: 'News' },
  { id: 'rss-creator', kind: 'rssField', label: 'dc:creator', value: 'Mara Chen' },
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The case for paper' },
]
const opinion: SourceNode[] = [
  { id: 'rss-category', kind: 'rssField', label: 'category', value: 'Opinion' },
  { id: 'rss-creator', kind: 'rssField', label: 'dc:creator', value: 'Mara Chen' },
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'Winter dispatch' },
]
const sponsored: SourceNode[] = [
  { id: 'rss-category', kind: 'rssField', label: 'category', value: 'Sponsored' },
  { id: 'rss-creator', kind: 'rssField', label: 'dc:creator', value: 'Staff' },
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'What the seal is for' },
]

assert.deepEqual(parsePublishWhen(null), emptyPublishWhen())
assert.equal(isWhenActive(parsePublishWhen({})), false)
assert.equal(itemMatchesWhen(null, news), true)
assert.equal(whenSentence(null), 'All items.')

const parsed = parsePublishWhen({
  join: 'all',
  conditions: [
    { field: 'rss-category', op: 'is', value: 'News' },
    { field: 'rss-creator', op: 'is-not', value: 'Staff' },
    { field: '', op: 'is', value: 'x' },
    { field: 'rss-title', op: 'explode', value: 'x' },
  ],
})
assert.equal(parsed.conditions.length, 2)
assert.equal(parsed.join, 'all')
assert.equal(itemMatchesWhen(parsed, news), true)
assert.equal(itemMatchesWhen(parsed, opinion), false)
assert.equal(itemMatchesWhen(parsed, sponsored), false)
assert.equal(
  whenSentence(parsed, news),
  'category is News and dc:creator is not Staff',
)
assert.equal(whenSampleFact(parsed, news), 'This sample matches. It would publish.')
assert.equal(
  whenSampleFact(parsed, opinion),
  'This sample does not match. It would be skipped.',
)

const anyWhen: PublishWhen = { ...parsed, join: 'any' }
assert.equal(itemMatchesWhen(anyWhen, news), true)
assert.equal(itemMatchesWhen(anyWhen, opinion), true)
assert.equal(itemMatchesWhen(anyWhen, sponsored), false)

assert.equal(
  conditionMatches({ field: 'rss-title', op: 'contains', value: 'paper' }, news),
  true,
)
assert.equal(
  conditionMatches({ field: 'rss-title', op: 'not-contains', value: 'paper' }, news),
  false,
)
assert.equal(
  conditionMatches({ field: 'rss-title', op: 'empty' }, news),
  false,
)
assert.equal(
  conditionMatches({ field: 'rss-missing', op: 'empty' }, news),
  true,
)
assert.equal(
  conditionMatches({ field: 'rss-title', op: 'not-empty' }, news),
  true,
)

const rawItem = { category: 'News', 'dc:creator': 'Mara Chen' }
assert.equal(
  itemMatchesWhen(
    {
      join: 'all',
      conditions: [{ field: 'rss-category', op: 'is', value: 'news' }],
    },
    rawItem,
  ),
  true,
)

const fields = originWhenFields([
  ...news,
  { id: 'rss-title', kind: 'resolved', label: 'title', value: 'x' },
])
assert.deepEqual(
  fields.map((f) => f.id),
  ['rss-category', 'rss-creator', 'rss-title'],
)

const blank = blankWhenCondition('rss-category')
assert.equal(blank.op, 'is')
assert.equal(blank.field, 'rss-category')

console.log('test-feed-map-when: ok')
