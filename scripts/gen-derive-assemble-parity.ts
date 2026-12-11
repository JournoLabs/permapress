/**
 * Writes what keeps permapress-api's Auto-publish writing the same archive as this app:
 *
 * - the derive/assemble parity fixture its pytest reads, so the server apply
 *   (permapress_api/auto_publish/derive_assemble.py) derives the same slug and sends
 *   feed-ingest the same `/archive` input as `assembleStoredHtml`;
 * - services/feed-ingest/src/archive.generated.js, a bundle of
 *   packages/imprint/src/archive.ts that `/archive` runs, so the html is the same bytes (0177).
 *
 *   bun scripts/gen-derive-assemble-parity.ts          # write
 *   bun scripts/gen-derive-assemble-parity.ts --check  # fail if either is stale
 *
 * PERMAPRESS_API_DIR overrides where permapress-api is (default: a sibling checkout).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { applyMapping, rssItemToSources, type FieldMapping } from '@seedprotocol/mapping'
import { assembleArchive, type ArchiveHead } from '@permapress/imprint'
import { genBody, rng, WELL_FORMED } from './archive-bodies'
import {
  applySlugDerive,
  assembleStoredHtml,
  bodyHtmlFromSource,
  htmlIsAssemble,
} from '../packages/app/src/helpers/feedMapDeriveAssemble'
import { POST_FEED_MAP_TARGETS } from '../packages/app/src/helpers/postFeedMapTargets'

const ROOT = resolve(import.meta.dirname, '..')
const API = resolve(process.env.PERMAPRESS_API_DIR ?? resolve(ROOT, '../permapress-api'))
const OUT = resolve(API, 'permapress_api/auto_publish/tests/fixtures/derive_assemble_parity.json')
const BUNDLE = resolve(API, 'services/feed-ingest/src/archive.generated.js')

type Case = { name: string; rawItem: Record<string, unknown>; mappings: FieldMapping[] }

const article = {
  title: 'Humanity’s U.S.A. Café — notes & <asides>',
  link: 'https://example.com/p/notes',
  guid: 'https://example.com/p/notes',
  creator: 'Dana Ruiz',
  pubDate: 'Tue, 29 Sep 2026 01:30:00 +0200',
  description: 'A short "summary" of the notes.',
  'content:encoded': '<p>First paragraph.</p><p>Second.</p>',
  'media:content': { $: { url: 'https://example.com/img/notes.jpg', medium: 'image' } },
}

const authorsLookup: FieldMapping = {
  sourceId: 'rss-creator',
  propertyName: 'authors',
  resolve: 'lookup',
  // The legacy `ref` shape, which the mapping package still reads as `refs`. The parity fixture
  // in permapress-api embeds this document as written, so switching to `refs` changes that fixture.
  lookup: { entries: [{ value: 'Dana Ruiz', ref: 'seed_uid_dana' }] },
} as unknown as FieldMapping

const cases: Case[] = [
  {
    name: 'derive-only slug, assemble headline dek byline body',
    rawItem: article,
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
      { sourceId: 'rss-description', propertyName: 'summary' },
      { sourceId: 'rss-pubDate', propertyName: 'datePublished' },
      authorsLookup,
      {
        sourceId: 'rss-content:encoded',
        propertyName: 'html',
        resolve: 'assemble',
        assemble: { blocks: ['headline', 'dek', 'byline', 'body'] },
      },
    ] as FieldMapping[],
  },
  {
    name: 'two-entry authors lookup prints only this item\'s author',
    rawItem: { ...article, creator: 'sam  okafor' },
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
      {
        ...authorsLookup,
        lookup: {
          entries: [
            { value: 'Dana Ruiz', ref: 'seed_uid_dana' },
            { value: 'Sam Okafor', ref: 'seed_uid_sam' },
          ],
        },
      },
      {
        sourceId: 'rss-content:encoded',
        propertyName: 'html',
        resolve: 'assemble',
        assemble: { blocks: ['headline', 'byline', 'body'] },
      },
    ] as FieldMapping[],
  },
  {
    name: 'mapped slug source wins over from-title fallback',
    rawItem: { ...article, slug: 'kept-as-is' },
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { sourceId: 'rss-slug', propertyName: 'slug', derive: { from: 'title', fallback: true } },
      { sourceId: 'rss-content:encoded', propertyName: 'html' },
    ] as FieldMapping[],
  },
  {
    name: 'empty slug source falls back to from title',
    rawItem: { ...article, slug: '' },
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { sourceId: 'rss-slug', propertyName: 'slug', derive: { from: 'title', fallback: true } },
      { sourceId: 'rss-content:encoded', propertyName: 'html' },
    ] as FieldMapping[],
  },
  {
    name: 'assemble with feature, no dek',
    rawItem: article,
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
      { sourceId: 'rss-media:content-0', propertyName: 'featureImage' },
      { sourceId: 'rss-pubDate', propertyName: 'datePublished' },
      {
        sourceId: 'rss-content:encoded',
        propertyName: 'html',
        resolve: 'assemble',
        assemble: { blocks: ['headline', 'byline', 'feature', 'body'] },
      },
    ] as FieldMapping[],
  },
  {
    name: 'podcast item: assemble with no body',
    rawItem: {
      title: 'Episode 14: The water board',
      link: 'https://example.com/p/ep14',
      creator: 'Sam Okafor',
      pubDate: '2026-09-21T11:00:00Z',
      enclosure: { url: 'https://example.com/ep14.mp3', type: 'audio/mpeg', length: '41822011' },
    },
    mappings: [
      { sourceId: 'rss-title', propertyName: 'title' },
      { propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } },
      { sourceId: 'rss-creator', propertyName: 'authors' },
      {
        sourceId: 'rss-content:encoded',
        propertyName: 'html',
        resolve: 'assemble',
        assemble: { blocks: ['headline', 'byline', 'body'] },
      },
    ] as FieldMapping[],
  },
]

function run(c: Case) {
  const sources = rssItemToSources(c.rawItem)
  // What the feed-ingest sidecar returns: package apply, resolve:* edges skipped.
  const bag = applyMapping(
    sources,
    c.mappings.filter((m) => m.sourceId && (!m.resolve || m.resolve === 'lookup')),
    POST_FEED_MAP_TARGETS,
  ) as Record<string, unknown>
  let out = applySlugDerive(bag, c.mappings, sources)
  let archiveInput: { head: ArchiveHead; body: string } | null = null
  if (htmlIsAssemble(c.mappings)) {
    const assembled = assembleStoredHtml({
      bodyHtml: bodyHtmlFromSource(c.mappings, sources, out),
      bag: out,
      mappings: c.mappings,
      sources,
    })
    archiveInput = assembled.archiveInput
    out = { ...out, html: assembled.html }
  }
  return {
    name: c.name,
    rawItem: c.rawItem,
    mappingDocument: { version: 1, sourceKind: 'rss', mappings: c.mappings },
    sidecarBag: bag,
    expected: { slug: out.slug ?? null, html: out.html ?? null, archiveInput },
  }
}

// What feed-ingest's /archive must return for a given input: the bundled archive.ts, run.
const archiveHead: ArchiveHead = {
  title: 'Humanity’s U.S.A. Café — notes & <asides>',
  summary: 'A short "summary" of the notes.',
  authors: ['Dana Ruiz', 'Sam Okafor'],
  datePublished: 'Tue, 29 Sep 2026 01:30:00 +0200',
  featureImage: 'https://example.com/img/notes.jpg?w=1200&h=630',
}
const archiveBodies = [...WELL_FORMED]
for (let seed = 1; seed <= 100; seed++) archiveBodies.push(genBody(rng(seed)))
const archiveCases = archiveBodies.map((body, index) => {
  const head: ArchiveHead = index % 4 === 0 ? {} : archiveHead
  return { head, body, html: assembleArchive(head, body) }
})

const fixture = {
  generatedBy: 'permapress/scripts/gen-derive-assemble-parity.ts',
  cases: cases.map(run),
  archiveCases,
}
const text = `${JSON.stringify(fixture, null, 2)}\n`

// The bundle imports parse5; its serializer's output is part of the bytes, so both sides
// pin the same version.
const parse5Of = (dir: string) =>
  (JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>
  }).dependencies.parse5
assert.equal(
  parse5Of(resolve(API, 'services/feed-ingest')),
  parse5Of(resolve(ROOT, 'packages/imprint')),
  'feed-ingest and @permapress/imprint must pin the same parse5.',
)

const built = await Bun.build({
  entrypoints: [resolve(ROOT, 'packages/imprint/src/archive.ts')],
  root: ROOT,
  target: 'node',
  format: 'esm',
  external: ['parse5'],
})
if (!built.success) throw new AggregateError(built.logs, 'archive.ts did not bundle')
const bundle = [
  '// Generated by permapress/scripts/gen-derive-assemble-parity.ts from',
  '// packages/imprint/src/archive.ts. Do not edit; change that file and regenerate (0177).',
  await built.outputs[0]!.text(),
].join('\n')

if (process.argv.includes('--check')) {
  assert.equal(readFileSync(OUT, 'utf8'), text, 'Parity fixture is stale. Run without --check.')
  assert.equal(readFileSync(BUNDLE, 'utf8'), bundle, 'archive.generated.js is stale. Run without --check.')
  console.log('derive/assemble parity fixture and archive bundle are current')
} else {
  writeFileSync(OUT, text)
  writeFileSync(BUNDLE, bundle)
  console.log(`wrote ${OUT}\nwrote ${BUNDLE}`)
}
