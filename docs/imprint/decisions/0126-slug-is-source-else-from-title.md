# 0126 — Slug is the mapped source when it has a value; otherwise from title

- **Status** — Accepted
- **Date** — 2026-09-24
- **Argued in** — study 19 §04, §12
- **Extends** — [0125](./0125-derive-assemble-are-transforms.md)

## Context

Auto-map already pairs a source named slug when one exists. When it does not, the
row stays empty and required. Public paths already fall back to `slugify(title)`
at read time. The map author is still nudged to fill a field the feed does not
have. The missing move is a default we will actually write, plus an honest
overwrite.

## Decision

**If a source is mapped and has a value, we store that value. If it is empty, we
write the slug of the title. The fact under the row says which.**

- No slug-shaped source: source select empty, transform **from title** (disabled),
  preview is `slugify(title)`, fact: *From title. The feed has no slug.* Persist
  a derive-only edge (`resolve: 'derive'`, no `sourceId`).
- Source mapped, transform copy: fact: *If empty, from title.* Persist the origin
  plus `derive: { from: 'title', fallback: true }`.
- Source mapped, transform from title: fact: *From title. The mapped source is
  ignored.*
- Auto-map writes the derive-only edge when nothing slug-shaped exists. It does
  not invent a leftover.
- Slugify is `@permapress/imprint` `slugify` — the same helper publication
  addresses and public paths already use. Non-Latin titles are that helper’s
  known limit, not a new control on this row.

## Alternatives

Always from title, click to edit — refused; there is nothing to click on a mapped
feed, and a source select is the edit.
A second slugify with a different alphabet — refused; two helpers will drift.
Make them turn a formula off to keep a feed slug — refused; they overwrite by
mapping a source.

## Consequences

- Principle 65. Host `autoMapFeed` injects the derive-only edge after package
  `autoMap` when slug is unmapped.
- FieldMapper coverage must treat a derive-only slug as mapped. Until the package
  does, the row looks required-empty while we write a slug — that violates
  principle 13. The Seed ask is required for an honest row.
- Public `slugify(title)` fallback at read time stays. The map now writes the
  same value into the sealed field when the feed has none.
