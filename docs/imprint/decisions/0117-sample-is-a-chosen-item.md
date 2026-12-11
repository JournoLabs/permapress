# 0117 — The sample is a chosen item in the feed, not only the latest

- **Status** — Accepted; **prev/next pills + *Sample · title · n of N* in the trigger** chrome superseded by [0120](./0120-feed-map-chrome-after-wells.md) (labeled Sample hairline; title only; *n of N* as a fact)
- **Date** — 2026-09-19
- **Argued in** — feed map UX review (map confidence across items)
- **Supersedes** — —
- **Extends** — [0113](./0113-feed-map-resolve-is-a-source.md), [0116](./0116-resolved-wells-name-origin-and-preview.md)

## Context

Load sample always builds the mapper from `items[0]`. Teaser items, podcasts without
enclosures on every entry, and alternate GUID shapes mean the latest item may not
exercise the map. Authors need to walk several items before leaving the pipeline
unattended.

## Decision

**The sample is a chosen item. Switching items keeps the map and re-resolves that item.**

- After Load sample, keep the full item list from the feed preview (titles, dates,
  source arrays). Do not discard all but the first.
- Under Load sample: a labeled **Sample** hairline (title only) and a quiet popover
  list of titles (same Command pattern as the publication picker). *{n} of {N}* is a
  fact under the field. Chrome detail: [0120](./0120-feed-map-chrome-after-wells.md).
- Switching item: rebuild sources from that item, probe URL-shaped fields for that
  item only, **keep mappings**, clear extract/file preview state. When a mapped
  origin is missing on this item, state a fact (*This item has no enclosure.*).
- Do not probe every item on Load sample. Cost stays on the selected item.

## Alternatives

Always use the latest item — refused; thin items hide map failures.
Probe the whole feed on load — refused; latency and server cost.
Reset mappings on switch — refused; the map is intent for the feed, not one item.

## Consequences

- `FeedMapPage` holds `feedItems` + `sampleIndex`; resolve enrich runs per selection.
- 0113’s “after Load sample” probe timing stands; the sample target is the chosen
  index, not only `[0]`.
- Principles gain a sample-item rule (see principles.md).
