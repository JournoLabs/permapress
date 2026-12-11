import assert from 'node:assert/strict'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { slugify } from '@permapress/imprint'
import {
  applySlugDerive,
  assembleStoredHtml,
  defaultAssembleBlocks,
  deriveOnlySlugMapping,
  ensureSlugDerive,
  formatArchiveDate,
  htmlIsAssemble,
  hygieneFeedMappings,
  isDeriveOnly,
  parseAssemble,
  parseDerive,
  slugFact,
  toggleAssembleBlock,
} from '../packages/app/src/helpers/feedMapDeriveAssemble'
import { parseMappings } from '../packages/app/src/helpers/feedMapDraft'
import { composeSamplePreview } from '../packages/app/src/helpers/feedMapSamplePreview'
import { composeFeedMapTestPlan } from '../packages/app/src/helpers/feedMapTestPlan'
import { POST_FEED_MAP_TARGETS } from '../packages/app/src/helpers/postFeedMapTargets'

const sources: SourceNode[] = [
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The Case for Paper' },
  {
    id: 'rss-description',
    kind: 'rssField',
    label: 'description',
    value: 'Why a published page may never tint the reading surface.',
  },
  {
    id: 'rss-content',
    kind: 'rssField',
    label: 'content:encoded',
    value: '<p>The reading surface is paper.</p>',
  },
  { id: 'rss-creator', kind: 'rssField', label: 'dc:creator', value: 'Maya Chen' },
  { id: 'rss-pubdate', kind: 'rssField', label: 'pubDate', value: '2026-03-12T12:00:00.000Z' },
  {
    id: 'rss-slug',
    kind: 'rssField',
    label: 'slug',
    value: 'winter-dispatch',
  },
]

assert.equal(formatArchiveDate('2026-03-12T12:00:00.000Z'), '12 March 2026')
assert.equal(slugify('The Case for Paper'), 'the-case-for-paper')

const deriveOnly = deriveOnlySlugMapping()
assert.equal(isDeriveOnly(deriveOnly), true)
assert.equal(slugFact(deriveOnly), 'From title. The feed has no slug.')

const withSlug = ensureSlugDerive([
  { sourceId: 'rss-title', propertyName: 'title' },
  { sourceId: 'rss-slug', propertyName: 'slug' },
])
assert.deepEqual(withSlug.find((m) => m.propertyName === 'slug')?.derive, {
  from: 'title',
  fallback: true,
})

const noSlug = ensureSlugDerive([{ sourceId: 'rss-title', propertyName: 'title' }])
assert.equal(isDeriveOnly(noSlug.find((m) => m.propertyName === 'slug')!), true)

const fromTitleBag = applySlugDerive(
  { title: 'The Case for Paper' },
  [deriveOnly],
  sources,
)
assert.equal(fromTitleBag.slug, 'the-case-for-paper')

const overwriteBag = applySlugDerive(
  { title: 'The Case for Paper', slug: 'ignored' },
  [{ sourceId: 'rss-slug', propertyName: 'slug', derive: { from: 'title', fallback: true } }],
  sources,
)
assert.equal(overwriteBag.slug, 'winter-dispatch')

const emptySourceBag = applySlugDerive(
  { title: 'The Case for Paper' },
  [
    {
      sourceId: 'rss-missing',
      propertyName: 'slug',
      derive: { from: 'title', fallback: true },
    },
  ],
  sources,
)
assert.equal(emptySourceBag.slug, 'the-case-for-paper')

const mapped: FieldMapping[] = [
  { sourceId: 'rss-title', propertyName: 'title' },
  deriveOnly,
  { sourceId: 'rss-description', propertyName: 'summary' },
  { sourceId: 'rss-content', propertyName: 'html' },
  { sourceId: 'rss-creator', propertyName: 'authors', resolve: 'lookup' },
  { sourceId: 'rss-pubdate', propertyName: 'datePublished' },
]

assert.deepEqual(defaultAssembleBlocks(mapped), ['headline', 'dek', 'byline', 'body'])

const assembledMap = hygieneFeedMappings(
  mapped.map((mapping) =>
    mapping.propertyName === 'html'
      ? { ...mapping, resolve: 'assemble' as const }
      : mapping,
  ),
)
assert.equal(htmlIsAssemble(assembledMap), true)
assert.ok(assembledMap.find((m) => m.propertyName === 'html')?.assemble?.blocks.includes('body'))

const featureOn = toggleAssembleBlock(assembledMap, 'feature')
assert.ok(featureOn.find((m) => m.propertyName === 'html')?.assemble?.blocks.includes('feature'))
const locked = toggleAssembleBlock(featureOn, 'body')
assert.ok(locked.find((m) => m.propertyName === 'html')?.assemble?.blocks.includes('body'))

const built = assembleStoredHtml({
  bodyHtml: '<p>The reading surface is paper.</p>',
  bag: {
    title: 'The Case for Paper',
    summary: 'Why a published page may never tint the reading surface.',
  },
  mappings: assembledMap,
  sources,
})
// 0174: the archive is an h-entry; the body is its e-content.
assert.equal(
  built.html,
  [
    '<article class="h-entry">',
    '<header>',
    '<h1 class="p-name">The Case for Paper</h1>',
    '<p class="p-summary">Why a published page may never tint the reading surface.</p>',
    '<p><span class="p-author h-card">Maya Chen</span> · <time class="dt-published" datetime="2026-03-12T12:00:00.000Z">12 March 2026</time></p>',
    '</header>',
    '<div class="e-content"><p>The reading surface is paper.</p></div>',
    '</article>',
  ].join('\n'),
)
assert.deepEqual(built.archiveInput, {
  head: {
    title: 'The Case for Paper',
    summary: 'Why a published page may never tint the reading surface.',
    authors: ['Maya Chen'],
    datePublished: '2026-03-12T12:00:00.000Z',
  },
  body: '<p>The reading surface is paper.</p>',
})
assert.deepEqual(built.head, ['headline', 'dek', 'byline'])

const emptyDek = assembleStoredHtml({
  bodyHtml: '<p>Body only.</p>',
  bag: { title: 'The Case for Paper' },
  mappings: assembledMap,
  sources: sources.filter((s) => s.id !== 'rss-description'),
})
assert.ok(emptyDek.omitted.some((fact) => fact.startsWith('Dek omitted')))
assert.equal(emptyDek.html.includes('<p></p>'), false)

const preview = composeSamplePreview(sources, assembledMap, POST_FEED_MAP_TARGETS)
assert.match(preview.storedHtml, /<h1 class="p-name">/)
assert.match(preview.storedHtml, /reading surface is paper/)
assert.equal(preview.storedHtml.includes('Published'), false)

const copyPreview = composeSamplePreview(sources, mapped, POST_FEED_MAP_TARGETS)
assert.equal(copyPreview.storedHtml.includes('<h1>'), false)
assert.match(copyPreview.storedHtml, /reading surface is paper/)

const mappedDerive = hygieneFeedMappings([
  {
    sourceId: 'rss-slug',
    propertyName: 'slug',
    resolve: 'derive',
    derive: { from: 'title', fallback: true },
  },
])
const slugAfterSource = mappedDerive.find((m) => m.propertyName === 'slug')
assert.equal(slugAfterSource?.resolve, undefined)
assert.deepEqual(slugAfterSource?.derive, { from: 'title', fallback: true })
assert.equal(slugFact(slugAfterSource), 'If empty, from title.')

const filledDerive = hygieneFeedMappings([{ propertyName: 'slug', resolve: 'derive' }])
assert.deepEqual(filledDerive[0]?.derive, { from: 'title', fallback: true })

const parsed = parseMappings([
  { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
  {
    sourceId: 'rss-content',
    propertyName: 'html',
    resolve: 'assemble',
    assemble: { blocks: ['headline', 'body'] },
  },
])
assert.ok(parsed)
assert.equal(isDeriveOnly(parsed![0]!), true)
assert.deepEqual(parsed![1]?.assemble?.blocks, ['headline', 'body'])
assert.deepEqual(parseDerive({ from: 'title', fallback: true }), {
  from: 'title',
  fallback: true,
})
assert.deepEqual(parseDerive({ from: 'summary' }), { from: 'summary' })
assert.equal(parseAssemble({ blocks: ['headline'] })?.blocks.includes('body'), true)

const plan = composeFeedMapTestPlan({ sources, mappings: assembledMap })
const htmlRow = plan.arweave.find((row) => row.kind === 'html')
assert.ok(htmlRow)
assert.match(htmlRow!.detail, /Stored field after sanitize/)

console.log('feed-map-derive-assemble: ok')
