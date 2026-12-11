import assert from 'node:assert/strict'
import { DOMParser } from 'linkedom'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import {
  composeFeedMapTestPlan,
  itemXmlFromFeed,
  sampleGuestViews,
  TEST_PLAN_SUMMARY,
} from '../packages/app/src/helpers/feedMapTestPlan'
import { composeSamplePreview } from '../packages/app/src/helpers/feedMapSamplePreview'

class XMLSerializerPolyfill {
  serializeToString(node: { outerHTML?: string }): string {
    return node.outerHTML ?? ''
  }
}

;(globalThis as unknown as { DOMParser: typeof DOMParser }).DOMParser = DOMParser
;(globalThis as unknown as { XMLSerializer: typeof XMLSerializer }).XMLSerializer =
  XMLSerializerPolyfill as unknown as typeof XMLSerializer

const html =
  '<h1>The harbour that moved</h1><p>The piles were driven in 1912.</p><img src="https://cdn.saltline.press/pier.jpg">'

const sources: SourceNode[] = [
  {
    id: 'rss-title',
    kind: 'rssField',
    label: 'title',
    value: 'The harbour that moved',
  },
  {
    id: 'rss-content',
    kind: 'rssField',
    label: 'content:encoded',
    value: html,
  },
  {
    id: 'rss-enclosure-0',
    kind: 'rssField',
    label: 'enclosure',
    value: 'https://cdn.saltline.press/harbour.jpg',
    meta: { url: 'https://cdn.saltline.press/harbour.jpg' },
  },
]

const mappings: FieldMapping[] = [
  { sourceId: 'rss-title', propertyName: 'title' },
  { sourceId: 'rss-content', propertyName: 'html' },
  { sourceId: 'rss-enclosure-0', propertyName: 'featureImage', resolve: 'file' },
]

const itemXml = `<item>
  <title>The harbour that moved</title>
  <link>https://saltline.press/harbour-that-moved</link>
</item>`

const plan = composeFeedMapTestPlan({
  sources,
  mappings,
  sampleXml: itemXml,
})

assert.equal(plan.heading, 'Publish preview')
assert.equal(plan.attestations.length, 2)
assert.equal(plan.attestations[0]?.kind, 'Post')
assert.equal(plan.attestations[0]?.detail, 'The harbour that moved')
assert.equal(plan.attestations[0]?.fact, 'new seed · would attest')
assert.equal(plan.attestations[1]?.kind, 'Version')
assert.equal(plan.attestations[1]?.fact, 'would attest')
assert.equal(
  plan.attestations.some((row) => /0x/.test(row.detail) || /0x/.test(row.fact)),
  false,
)
assert.equal(
  plan.arweave.some((row) => /0x/.test(row.detail) || /0x/.test(row.fact)),
  false,
)

const htmlRow = plan.arweave.find((row) => row.kind === 'html')
assert.ok(htmlRow)
assert.match(htmlRow!.detail, /Stored field after sanitize/)
assert.equal(htmlRow!.fact, 'would upload')

const feature = plan.arweave.find((row) => row.kind === 'featureImage')
assert.ok(feature)
assert.match(feature!.detail, /harbour\.jpg/)
assert.equal(feature!.fact, 'would upload')

const inline = plan.arweave.find((row) => row.kind === 'inline image')
assert.ok(inline)
assert.match(inline!.detail, /pier\.jpg/)
assert.equal(plan.summary, TEST_PLAN_SUMMARY)
assert.equal(/\d/.test(plan.summary), false)
assert.equal(plan.sampleXml, itemXml)
assert.equal(/seal|save|turn on/i.test(`${plan.heading} ${plan.summary}`), false)

// Given the Page view's model, the plan reads its bag instead of mapping the sample again.
assert.deepEqual(
  composeFeedMapTestPlan({
    sources,
    mappings,
    sampleXml: itemXml,
    preview: composeSamplePreview(sources, mappings),
  }),
  plan,
)

const draftPlan = composeFeedMapTestPlan({
  sources,
  mappings: [{ sourceId: 'rss-title', propertyName: 'title' }],
})
assert.equal(draftPlan.arweave.length, 0)
assert.equal(draftPlan.summary, TEST_PLAN_SUMMARY)

const skipped = composeFeedMapTestPlan({
  sources,
  mappings,
  sampleXml: itemXml,
  publishWhen: {
    join: 'all',
    conditions: [{ field: 'rss-title', op: 'is', value: 'Other' }],
  },
})
assert.equal(skipped.heading, 'Publish preview')
assert.equal(skipped.summary, 'Would skip.')
assert.equal(skipped.skipped, true)
assert.equal(skipped.attestations.length, 0)
assert.equal(skipped.arweave.length, 0)
assert.equal(/seal|save|turn on/i.test(`${skipped.heading} ${skipped.summary}`), false)

assert.deepEqual(sampleGuestViews('test'), ['plan', 'page', 'html', 'sample'])
assert.deepEqual(sampleGuestViews('extract'), ['page', 'html'])
assert.equal(sampleGuestViews('extract').includes('plan'), false)

const rssFeed = `<?xml version="1.0"?>
<rss version="2.0"><channel>
<item><title>One</title></item>
<item><title>Two</title></item>
</channel></rss>`
const first = itemXmlFromFeed(rssFeed, 1)
assert.ok(first)
assert.match(first, /Two/)

const atomFeed = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Atom one</title></entry>
</feed>`
const atom = itemXmlFromFeed(atomFeed, 0)
assert.ok(atom)
assert.match(atom, /Atom one/)

console.log('feed-map-test-plan: ok')
