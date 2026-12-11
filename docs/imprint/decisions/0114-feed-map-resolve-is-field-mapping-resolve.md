# 0114 — Resolve intent is `FieldMapping.resolve` on the origin source

- **Status** — Accepted; **HTML preview-disclosure clause superseded by [0115](./0115-sample-preview-is-a-guest.md)**; **author-UI “pass `buildResolvedSourceNodes` into FieldMapper” clause superseded by [0121](./0121-feed-map-is-property-rows.md)** (origins only into rows; enrich stays for Preview)

## Context

0113 named the behaviour: probe URL-shaped fields, pair an extract or a file, preview
the result, never copy a raw URL into `html`. The host invented display and persist ids
shaped `resolve:rss-link:extract` because FieldMapper only stored `{ sourceId, propertyName }`.

`@seedprotocol/mapping` now owns that vocabulary. Derived wells use
`{originId}@extract` / `{originId}@file` with `kind: 'resolved'`. Persisted edges carry
`resolve: 'extract' | 'file'` on the **origin** source id. Hosts that keep inventing
`resolve:` prefixes fight the package and break `applyMapping` / `autoMap`.

Probe, Bring-in extract, media proxy, file storage, Preview page/file, and Imprint
`--map-*` stay in PermaPress. Sync `applyMapping` never fetches.

## Decision

**Persist resolve as a field on the mapping edge. Display ids are package-owned.**

```ts
{ sourceId: 'rss-link', propertyName: 'html', resolve: 'extract' }
{ sourceId: 'rss-enclosure-0', propertyName: 'featureImage', resolve: 'file' }
```

- Author UI: `rssXmlToSources` → `buildResolvedSourceNodes` → `FieldMapper` with
  `theme="unstyled"`. Pair paint uses package `data-pair` / `data-mapping-index`.
- Sample probe still runs after Load sample (host `POST /api/feeds/resolve`). Enrich
  derived node `meta` for Preview page/file; do not invent host source ids.
- Pipeline: ordinary copy via `applyMapping` (skips `resolve` edges); host apply of
  extract/file jobs from `mapping.resolve` + origin `sourceId`.
- Principle 59 stands. 0113’s probe order, class table, and Auto-map preferences
  stay. HTML preview is [0115](./0115-sample-preview-is-a-guest.md). File disclosure
  stays. Only the id / persist shape changes.

## Alternatives

Keep host `resolve:` prefixes — refused; duplicates the package and skips sync apply.
Wait for Seed `Audio` / `Video` dataTypes — not required; named `audio` / `video` File
properties are enough.

## Consequences

- Mapping documents and `_valid_mapping_document` accept optional `resolve`.
- Legacy `resolve:…:job` sourceIds normalize to origin + `resolve` on read/write.
- Host CSS targets `data-pair="0"…"7"`; drop MutationObserver pair matching.
- "Asks for `@seedprotocol/mapping` (study 17 / feed map)" records what landed.
