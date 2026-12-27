import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser })
const { sanitizeHtml } = await import('@permapress/imprint')
const { testedPreview } = await import('./testedPreview')

const sources = [
  { id: 'rss-title', kind: 'rssField' as const, label: 'title', value: 'The feed’s title' },
  { id: 'rss-creator', kind: 'rssField' as const, label: 'creator', value: 'M. Ruiz' },
]
const mappings = [
  { propertyName: 'title', sourceId: 'rss-title' },
  { propertyName: 'authors', sourceId: 'rss-creator', resolve: 'lookup' as const, lookup: { entries: [] } },
]
const identities = [
  { ref: 'uid-1', name: 'Ada Reyes', published: true, seedUid: 'uid-1', seedLocalId: 'l1' },
  { ref: 'uid-2', name: 'Marisol Ruiz', published: true, seedUid: 'uid-2' },
]
const preview = (bag: Record<string, unknown>) => testedPreview({ bag, sources, mappings, identities })

test('the stored html is the bag’s, sanitized', () => {
  const html = '<p>Hello</p><script>alert(1)</script>'
  expect(preview({ html }).storedHtml).toBe(sanitizeHtml(html))
  expect(preview({ html }).storedHtml).not.toContain('script')
})
test('the head comes from the bag, whatever the item says', () => {
  const post = preview({ title: 'Bag', summary: 'S', featureImage: 'https://example.com/a.jpg' }).post!
  expect(post).toMatchObject({ title: 'Bag', summary: 'S', feature: 'https://example.com/a.jpg' })
  expect(preview({}).post).toMatchObject({ title: '', summary: '', feature: '' })
})
test('each identity in the bag is named, in order', () =>
  expect(preview({ authors: ['uid-2', 'uid-1'] }).post!.byline).toEqual(['Marisol Ruiz', 'Ada Reyes']))
test('no identity in the bag: the name the item prints', () => expect(preview({}).post!.byline).toEqual(['M. Ruiz']))
test('an identity the page doesn’t know prints the item’s name, never a uid', () =>
  expect(preview({ authors: ['uid-1', '0xunknown'] }).post!.byline).toEqual(['M. Ruiz']))
