import assert from 'node:assert/strict'
import { DOMParser } from 'linkedom'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { POST_FEED_MAP_TARGETS } from '../packages/app/src/helpers/postFeedMapTargets'
import {
  composeExtractPreview,
  composeSamplePreview,
  typesetArchiveHead,
} from '../packages/app/src/helpers/feedMapSamplePreview'
import {
  enrichResolvedSources,
  mappingGapFacts,
  sampleItemTitle,
} from '../packages/app/src/helpers/feedMapResolve'

const sources: SourceNode[] = [
  {
    id: 'rss-title',
    kind: 'rssField',
    label: 'title',
    value: 'The harbour that moved',
  },
  {
    id: 'rss-description',
    kind: 'rssField',
    label: 'description',
    value: 'The walkway closed on a Tuesday.',
  },
  {
    id: 'rss-content',
    kind: 'rssField',
    label: 'content:encoded',
    value: '<h1>The harbour that moved</h1><p>The piles were driven in 1912.</p>',
  },
  {
    id: 'rss-link',
    kind: 'rssField',
    label: 'link',
    value: 'https://saltline.press/harbour-that-moved',
    meta: { url: 'https://saltline.press/harbour-that-moved' },
  },
]

const mappings: FieldMapping[] = [
  { sourceId: 'rss-title', propertyName: 'title' },
  { sourceId: 'rss-description', propertyName: 'summary' },
  { sourceId: 'rss-content', propertyName: 'html' },
  { sourceId: 'rss-link', propertyName: 'importUrl' },
]

const model = composeSamplePreview(sources, mappings, POST_FEED_MAP_TARGETS)
assert.equal(model.sampleUrl, 'https://saltline.press/harbour-that-moved')
assert.match(model.storedHtml, /piles were driven/)
assert.match(model.storedHtml, /<h1>/)
assert.equal(model.imagesAtPublisher, false)

const extractMappings: FieldMapping[] = [
  { sourceId: 'rss-link', propertyName: 'html', resolve: 'extract' },
]
const extractSources: SourceNode[] = [
  ...sources,
  {
    id: 'rss-link@extract',
    kind: 'resolved',
    label: 'page',
    subtitle: 'link',
    value: 'The piles…',
    meta: {
      originId: 'rss-link',
      resolve: 'extract',
      from: 'link',
      extractHtml: '<p>From the extract.</p><img src="https://cdn.saltline.press/pier.jpg">',
      url: 'https://saltline.press/harbour-that-moved',
    },
  },
]

const extracted = composeSamplePreview(extractSources, extractMappings, POST_FEED_MAP_TARGETS)
assert.match(extracted.storedHtml, /From the extract/)
assert.equal(extracted.imagesAtPublisher, true)
assert.equal(extracted.sampleUrl, 'https://saltline.press/harbour-that-moved')

const wellOnly = composeExtractPreview(extractSources[extractSources.length - 1]!)
assert.equal(wellOnly.fromOrigin, 'link')
assert.match(wellOnly.storedHtml, /From the extract/)

assert.equal(sampleItemTitle(sources), 'The harbour that moved')
assert.deepEqual(mappingGapFacts([{ sourceId: 'rss-enclosure-0', propertyName: 'featureImage' }], sources), [
  'This item has no enclosure-0.',
])

const withCandidates: SourceNode[] = [
  {
    id: 'rss-link',
    kind: 'rssField',
    label: 'link',
    value: 'https://example.com/a',
    meta: { url: 'https://example.com/a' },
  },
  {
    id: 'rss-link@extract',
    kind: 'resolved',
    label: 'link → extract HTML',
    value: 'https://example.com/a',
    meta: { originId: 'rss-link', resolve: 'extract', class: 'html', url: 'https://example.com/a' },
  },
  {
    id: 'rss-link@file',
    kind: 'resolved',
    label: 'link → file',
    value: 'https://example.com/a',
    meta: { originId: 'rss-link', resolve: 'file', class: 'image', url: 'https://example.com/a' },
  },
]
const enriched = enrichResolvedSources(withCandidates, 'rss-link', {
  class: 'html',
  contentType: 'text/html',
  extractHtml: '<p>Hello</p>',
})
const pageWell = enriched.sources.find((s) => s.id === 'rss-link@extract')
assert.equal(pageWell?.label, 'page')
assert.equal(pageWell?.subtitle, 'link')
assert.equal(pageWell?.meta?.from, 'link')
assert.equal(
  enriched.sources.some((s) => s.id === 'rss-link@file'),
  false,
)

const assembled = composeSamplePreview(
  sources,
  [
    { sourceId: 'rss-title', propertyName: 'title' },
    { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
    { sourceId: 'rss-description', propertyName: 'summary' },
    {
      sourceId: 'rss-content',
      propertyName: 'html',
      resolve: 'assemble',
      assemble: { blocks: ['headline', 'dek', 'body'] },
    },
  ],
  POST_FEED_MAP_TARGETS,
)
assert.match(assembled.storedHtml, /^<article class="h-entry">\n<header>\n<h1 class="p-name">The harbour that moved<\/h1>/)
assert.match(assembled.storedHtml, /piles were driven/)
assert.equal(assembled.storedHtml.includes('<figure>'), false)
assert.deepEqual(assembled.head, ['headline', 'dek'])
assert.equal(assembled.storedHtml.includes('data-imprint-head'), false)
assert.equal(model.head, undefined)

// 0154 — Page marks the head; the stored string does not change.
;(globalThis as { DOMParser?: unknown }).DOMParser = DOMParser
const set = typesetArchiveHead(assembled.storedHtml, assembled.head)
assert.match(set, /<header data-imprint-head="group">/)
assert.match(set, /<h1 [^>]*data-imprint-head="headline"[^>]*>The harbour that moved<\/h1>/)
assert.match(set, /<p [^>]*data-imprint-head="dek"[^>]*>The walkway/)
assert.equal((set.match(/data-imprint-head/g) ?? []).length, 3)
// The h-entry names its blocks, so a dek-less byline is not mistaken for a dek (0154).
assert.match(
  typesetArchiveHead(
    '<article class="h-entry"><header><h1 class="p-name">T</h1><p><span class="p-author h-card">A</span></p></header><div class="e-content"><p>B</p></div></article>',
  ),
  /<p data-imprint-head="byline"><span class="p-author h-card">A<\/span><\/p><\/header><div class="e-content"><p>B<\/p>/,
)
assert.equal(
  typesetArchiveHead('<h1>Ghost head</h1><p>Body.</p>'),
  '<h1 data-imprint-head="headline">Ghost head</h1><p>Body.</p>',
)
assert.equal(typesetArchiveHead('<p>Body only.</p>'), '<p>Body only.</p>')
assert.equal(
  typesetArchiveHead('<p>Dek moved by sanitize.</p>', ['headline', 'dek']),
  '<p>Dek moved by sanitize.</p>',
)

// 0298 — the head comes from the mapped fields, whatever the html row's transform.
assert.equal(assembled.post?.title, 'The harbour that moved')
assert.match(assembled.post?.summary ?? '', /^The walkway/)
assert.deepEqual(assembled.post?.byline, [])

console.log('feed-map-sample-preview: ok')
