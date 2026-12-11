import assert from 'node:assert/strict'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import {
  applyHostMappingChange,
  autoMapFeed,
  sampleItemMappings,
} from '../packages/app/src/helpers/feedMapResolve'
import { POST_FEED_MAP_TARGETS } from '../packages/app/src/helpers/postFeedMapTargets'

const sources: SourceNode[] = [
  {
    id: 'rss-link',
    kind: 'rssField',
    label: 'link',
    value: 'https://example.com/the-case-for-paper',
  },
  {
    id: 'rss-content',
    kind: 'rssField',
    label: 'content:encoded',
    value: '<p>The reading surface is paper.</p>',
  },
  {
    id: 'rss-enclosure',
    kind: 'rssField',
    label: 'enclosure',
    value: 'https://example.com/hero.jpg',
  },
]

const extractHtml: FieldMapping = {
  sourceId: 'rss-link',
  propertyName: 'html',
  resolve: 'extract',
}

const cited: FieldMapping[] = [
  extractHtml,
  { sourceId: 'rss-link', propertyName: 'importUrl' },
]

const afterRemove = applyHostMappingChange(cited, [extractHtml], sources)
assert.equal(
  afterRemove.mappings.some((mapping) => mapping.propertyName === 'importUrl'),
  false,
  '× on importUrl stays gone while html is still mapped',
)
assert.equal(afterRemove.note, null)

const afterExtract = applyHostMappingChange(
  [{ sourceId: 'rss-content', propertyName: 'html' }],
  [extractHtml],
  sources,
)
assert.ok(
  afterExtract.mappings.some((mapping) => mapping.propertyName === 'importUrl'),
  'newly choosing extract cites importUrl',
)
assert.match(afterExtract.note ?? '', /importUrl/)

const afterFile = applyHostMappingChange(
  [],
  [
    {
      sourceId: 'rss-enclosure',
      propertyName: 'featureImage',
      resolve: 'file',
    },
  ],
  sources,
)
assert.ok(
  afterFile.mappings.some((mapping) => mapping.propertyName === 'importUrl'),
  'newly choosing file cites importUrl',
)

const afterUnrelated = applyHostMappingChange(
  cited,
  [
    ...cited,
    { sourceId: 'rss-content', propertyName: 'summary' },
  ],
  sources,
)
assert.equal(
  afterUnrelated.mappings.filter((mapping) => mapping.propertyName === 'importUrl').length,
  1,
)

// Switching the sample keeps the author's map as it stands: an importUrl they removed while
// html stays on extract does not come back.
for (const keptHost of [
  extractHtml,
  { sourceId: 'rss-enclosure', propertyName: 'featureImage', resolve: 'file' } as FieldMapping,
]) {
  const resampled = sampleItemMappings(sources, {
    keepMappings: true,
    existingMappings: [keptHost],
  })
  assert.deepEqual(resampled, [keptHost], `resample keeps ${keptHost.propertyName} without importUrl`)
}

// A new feed still cites importUrl, from autoMapFeed.
const fresh = sampleItemMappings([
  ...sources,
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The case for paper' },
])
assert.ok(
  fresh.some((mapping) => mapping.propertyName === 'importUrl'),
  'a new feed maps importUrl',
)

// A new map pairs the item's own date (0259): package autoMap pairs neither name.
const dateSources = (ids: string[]): SourceNode[] =>
  ids.map((id) => ({ id, kind: 'rssField', label: id.slice(4), value: '2020-09-28T23:30:00.000Z' }))
const dateEdge = (ids: string[]) =>
  autoMapFeed(dateSources(ids), POST_FEED_MAP_TARGETS).find(
    (mapping) => mapping.propertyName === 'datePublished',
  )
assert.equal(dateEdge(['rss-pubDate', 'rss-isoDate'])?.sourceId, 'rss-isoDate')
assert.equal(dateEdge(['rss-pubDate'])?.sourceId, 'rss-pubDate')
assert.equal(dateEdge(['rss-title']), undefined)

console.log('feed-map-host-mapping: ok')
