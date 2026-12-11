# 0116 — Resolved wells name their origin and preview their own extract

- **Status** — Accepted; **host Preview strip as shipping chrome** superseded by [0120](./0120-feed-map-chrome-after-wells.md) (Preview is a word on the well; strip remains a stopgap only); **_not sealed_ bar fact superseded by [0160](./0160-sealed-leaves-the-copy.md)** (*not published*)
- **Date** — 2026-09-19
- **Argued in** — feed map UX review (duplicate page wells; multi-extract Preview page)
- **Supersedes** — [0115](./0115-sample-preview-is-a-guest.md)’s author-facing **Preview page** pill (offered when `html` is mapped) and principle 63 for that control. The 0115 guest *shape* (full-viewport, Page + HTML, no seal) stands for extract preview. Mapped-specimen Preview page is deferred.
- **Extends** — [0113](./0113-feed-map-resolve-is-a-source.md), [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md), [0115](./0115-sample-preview-is-a-guest.md)

## Context

After Load sample, every HTML URL injects a well labeled `page`. When `link` and `guid`
share a URL, two identical wells appear with no origin. They sit in Sources like RSS
fields, so they read as XML rather than derived extracts. One bottom **Preview page**
composes the mapped specimen — confusing when several extracts exist, and it answers a
different question than “did we extract the right URL?”

## Decision

**Resolved wells name the field they came from. Each enriched well previews itself.**

### Label

After host enrich, the well label is the class word plus a mono origin suffix:

- `page · link`, `page · guid`, `page · enclosure`
- `image · enclosure`, `audio · …`, `video · …`

Origin is the base field label (or id without `rss-`), not a hue. Kind stays
`resolved`. Do not collapse same-URL extracts into one well — the author may still
pair either origin.

### Derivation cue

One quiet fact under the Map intro: *Resolved wells are from the sample URL, not the
feed XML.* No third column.

### Per-well Preview

- Each enriched `page` well offers **Preview**. It opens a full-viewport guest of
  **that well’s `extractHtml` only**. Default view **HTML** (mono, paper, wrap).
  Optional **Page** typesets only that extract in specimen mode. Toolbar: *From
  {origin} · sample item*, URL as a link, *not sealed*, Close. Escape closes. No seal,
  no Published, no mapped title/authors invented from other fields.
- Each enriched file well offers **Preview** → 0113’s in-place file disclosure for
  that well’s proxy URL.
- Remove the bottom **Preview page** and the single **Preview file** when multiple
  resolved wells exist. FieldMapper **Preview JSON** stays.
- Shipping chrome: the word **Preview** on the well itself
  ([0120](./0120-feed-map-chrome-after-wells.md)). Until FieldMapper exposes a
  per-source action slot, a host strip listing resolved wells → Preview is an
  acceptable stopgap, not the shipping design.

## Alternatives

Keep undifferentiated `page` labels — refused; duplicate URLs are unusable.
Collapse same-URL extracts — refused; pairing either origin must remain.
Keep bottom Preview page for the mapped specimen alongside per-well — deferred;
per-well extract is the shipping surface.
Subtitle slot in FieldMapper — welcome; not required for v1 (label suffix is enough).

## Consequences

- Principles 59, 60–62 stand; 63 is rewritten for per-well extract Preview.
- Host `enrichResolvedSources` sets the origin suffix on `label`.
- `FeedMapPage` mounts extract guests from resolved wells, not from `hasHtmlMapping`.
- Mapped-specimen guest (0115’s original ask) may return later under a different verb.
