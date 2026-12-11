# 0121 — The feed map is property-keyed rows

- **Status** — Accepted
- **Date** — 2026-09-20
- **Argued in** — no study — Seed FieldMapper redesign handoff (`feature/field-mapper-phase3-theming`); review against 0109 / 56
- **Supersedes** — the “two-pane / click-source-then-property / bezier connectors” clauses of [0109](./0109-feed-map-is-a-paper-tool.md); the chromatic-well / `--map-*` pair-outline clauses of [0111](./0111-feed-map-pairing-is-chromatic.md) and [0112](./0112-feed-map-pair-is-the-outline.md) for this surface; principles 56, 58, 59, and 63 as first written for wires
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md), [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md), [0120](./0120-feed-map-chrome-after-wells.md)

## Context

0109 named FieldMapper as the machine and locked the shipping interaction to two panes,
click to pair, and connectors. That surface collapses once resolved wells expand for
RSS → Post (~28 source cards). Seed shipped property-keyed rows and a theming contract
so the host can paint without forking the package. Persist format is unchanged:
`FieldMapping[]` with optional `resolve` on the origin source id ([0114](./0114-feed-map-resolve-is-field-mapping-resolve.md)).

0109 already refused a *host-built* dropdown grid because leftover sources vanish and
the package is replaced. Opting into FieldMapper’s own `layout="rows"` is restyle of
the machine, not a fork. The load-bearing law of 0109 is “FieldMapper is the machine,”
not “two panes forever.”

## Decision

**The feed map is property-keyed rows. FieldMapper is still the machine. Restyle it.**

- `layout="rows"` `rowKey="property"`. Each Post field is a sentence: choose a source,
  then extract / file when the URL needs resolving. Default visible set is required +
  mapped (`defaultRows="requiredAndMapped"`); a filter shows the rest. The inspector
  stays so unused RSS fields do not disappear.
- Required targets: `title`, `slug`, `html`.
- Pass **origin** sources into FieldMapper. Do not pass `buildResolvedSourceNodes`
  into the rows UI. Host enrich of resolved wells continues for Preview outside the
  mapper. Persist edges keep `{ sourceId, propertyName, resolve? }` on the origin id.
- Rows are form sentences, not pairing wells. Selects use the hairline on `--field`
  ([0074](./0074-editable-hairline-not-well.md), [0099](./0099-field-hairline-is-field.md));
  focus is `--ink`. No 8px `--wash` wells and no `--map-*` pair outlines on this
  surface — those solved crossed SVG. State is `data-state` / `data-resolve` /
  `data-required`, spoken as facts in `--ink-3`. No warning yellow, no success green,
  no seal blue, no second `--press` (Turn on remains the page’s one fill).
- Theme: `theme="none"`. Host paints under `.imprint-mapper`. Do not swap package
  buttons for Imprint `Button` (its default is `--press`).
- Preview: package `slots.preview="row"` for the mapped sample snippet. Extract /
  file **Preview** (12.5px, `--ink-3`) stays the shipping word; until a per-row
  accessory exists, the host strip under the mapper remains the stopgap
  ([0120](./0120-feed-map-chrome-after-wells.md)). Do not invent an overlay.
- Measure: keep `max-w-4xl` for the first paint. Tightening to the form measure is
  allowed later if rows read as a form without the inspector needing the wider column.
- Chrome around the machine (sample field, Save / Run test / Turn on, Runs) is
  unchanged from [0120](./0120-feed-map-chrome-after-wells.md).

## Alternatives

Keep wires and restyle only — refused; the card count fails the job.
Host-built dropdown grid — refused; replaces the package and hides leftover sources
(0109).
`useFieldMapper` with fully bespoke markup — refused for v1; CSS / `classNames` /
`slots` are enough.
Keep chromatic `--map-*` outlines on rows — refused; there is no crossing SVG to
disambiguate.

## Consequences

- Principles 56, 58, 59, and 63 are rewritten. 0110, 0115–0120 stand for publication
  name, sample guest, archival html, lifecycle verbs, and chrome.
- `FeedMapPage` opts into rows; `feedsMapper.css` drops wire / `data-pair` rules once
  unused on this page.
- "Asks for `@seedprotocol/mapping` (study 17 / feed map)" records rows / theming as landed
  and keeps the per-row Preview accessory open.
- Merge waits on a published `@seedprotocol/mapping` pin that includes Phases 1–3
  (local `seed-sdk:link` is for development only).
