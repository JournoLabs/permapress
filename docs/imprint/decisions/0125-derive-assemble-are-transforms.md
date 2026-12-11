# 0125 — Derive and assemble are transforms on a FieldMapper row

- **Status** — Accepted
- **Date** — 2026-09-24
- **Argued in** — study 19 §01–§03, §08
- **Extends** — [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md), [0121](./0121-feed-map-is-property-rows.md)

## Context

Required feed-map targets are `title`, `slug`, and `html`. Auto-map fills title and
often html. Slug is frequently empty: RSS has a guid or a link, not a permalink. The
sealed `html` field is the artifact that has to stand alone ([0119](./0119-html-is-archival-at-ingest.md)).
A typical RSS `content:encoded` arrives without a headline. The public compositor
still draws title, dek, and byline from schema fields and strips leading twins
([0093](./0093-compositor-owns-the-head.md)). The bytes on Arweave will not.

Neither job is a formula language. Principle 56 says FieldMapper is the machine.
Principle 59 already taught extract and file as a per-row transform. Derive and
assemble are the next two words in that select.

## Decision

**Derive writes a property from another property. Assemble writes stored `html` from
properties already mapped. Both are transforms on a FieldMapper row. Neither is a
language.**

```ts
{ propertyName: 'slug', resolve: 'derive', derive: { from: 'title', fallback: true } }
{ sourceId: 'rss-slug', propertyName: 'slug', derive: { from: 'title', fallback: true } }
{ sourceId: 'rss-content-encoded', propertyName: 'html', resolve: 'assemble',
  assemble: { blocks: ['headline', 'dek', 'byline', 'body'] } }
```

- Edges stay `{ sourceId?, propertyName, resolve? }` on the origin id. Two optional
  host-owned keys until the package grows the words: `derive`, `assemble`.
- A derive-only slug has no `sourceId`. Leftover sources are RSS fields. A computed
  value is not one.
- Shipping transform labels stay **copy**, **extract**, **file**, **lookup**. New
  words only: **from title** (slug), **assemble** (html). Do not rename copy.
- One `resolve` per edge. Extract then assemble is not this record.
- Apply may ship host-owned, the way lookup shipped. Sync `applyMapping` may skip
  these jobs until the package adopts them.

This is not open question 8. Assembly writes mapped fields into `html`. It does not
emit a second, fully typeset Arweave file.

## Alternatives

A Formatter step beside the map — refused; we already have the row.
An expression in the html row (`{{ $json.title }}`) — refused; a programming
surface, and the moment assemble is a textarea we are competing on composition
([0089](./0089-compose-elsewhere-rss-is-premium.md)).
A read-only formula column — refused; a source slug must overwrite per item
without converting the field.
A synthetic source named “from title” — refused; pollutes the inspector.
A host-built archive designer that hides leftover RSS fields — refused; repeats
the grid [0121](./0121-feed-map-is-property-rows.md) retired.
Inventing a head at Preview without assemble — refused; [0119](./0119-html-is-archival-at-ingest.md).

## Consequences

- Principles 59, 64. Slug overwrite is [0126](./0126-slug-is-source-else-from-title.md).
  Assemble blocks are [0127](./0127-assemble-writes-named-blocks.md).
- "Asks for `@seedprotocol/mapping` (study 17 / feed map)" records the optional Seed ask.
  Host apply and persist can ship first.
- Auto-map must not default html to assemble. Ghost extracts already carry a head.
  “Looks like a body fragment” needs a rule before it becomes a default.
