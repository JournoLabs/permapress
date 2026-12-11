# 0111 — Pairing on the map is chromatic. Nodes are wells.

- **Status** — Accepted; **chromatic-well / `--map-*` clauses for the shipping feed map superseded by [0121](./0121-feed-map-is-property-rows.md)**
- **Date** — 2026-09-18
- **Argued in** — study 17 §05–§06, revised after use
- **Supersedes** — the “hairline rows at radius zero” and “pairing lines are `--ink-3` / no connector rainbow” clauses of [0109](./0109-feed-map-is-a-paper-tool.md); principle 58 as first written
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md)

## Context

0109 painted the mapper as hairline rows and ink connectors so it would not invent a
palette or a second surface. After use, both choices fail the job. Crossed ink lines
cannot be told apart without hovering every pair. A grid of underlines does not group
a label with its sample value, so the two panes stop reading as nodes you pair.

The SDK rainbow cannot come back as-is: it enters the seal band and reuses a publish
green and a warning yellow. The marketing homepage already draws this kind of diagram —
the fan-out’s four destination strokes — from a recorded key
([0103](./0103-record-colour-is-the-seal.md)).

## Decision

**A pairing on the feed map is a colour. A node is a well.**

Connector hues, in order, cycling:

```
--map-1: #A24F00   /* marketing --c-store  · permanent storage */
--map-2: #008008   /* marketing --c-client · other Seed clients */
--map-3: #A600B8   /* marketing --c-page   · the page we host   */
--map-4: #0D7E57   /* --pub-1 */
--map-5: #C81E5A   /* --pub-2 */
--map-6: #5A45D6   /* --pub-3 */
--map-7: #3F5414   /* --pub-5 Moss */
--map-8: #A8620E   /* --pub-4 */
```

`--c-record` / `--seal` is not in the set. Blue still means there is a record of this.
`--map-3` is the marketing page colour (press family) used as a **stroke**, not a fill.
Connect remains the only `--press` fill. Type stays a mono word, not a hue chip.
Hover thickens the pair’s own colour; it does not turn the line ink or amber.

The first three hexes are imported from the marketing key so the map and the fan-out
speak the same chromatic language. The rest are publication accents, already audited
to skip both reserved bands, used here only as pair ids — not as a title mark on
this page.

Mapper nodes sit in a `--wash` well, 1px `--rule`, **8px radius**. They are contained
units (label + sample), not record fields and not media. 0074 still forbids wells on
addressed fields (publication, URL, the inline name). 16px remains media. Selection
inside a well is `--press-soft` and a 1px `--ink` edge.

## Alternatives

Ink connectors — refused after use; the cards naming the pair is not enough when
lines cross.
SDK rainbow as-is — refused; seal-band blue, `#10b981`, `#f59e0b`.
All four marketing key colours including `--c-record` — refused; a pairing is not a
record.
`--pub-*` only — legal, but ignores the homepage fan-out the product already uses
for coloured connectors.
Hairline rows — refused after use; the node is a unit.

## Consequences

- Principle 58 is rewritten. 0109’s machine, measure, and Connect clauses stand.
- Host CSS assigns `--map-n` to FieldMapper SVG paths by index. Do not take the
  package’s `CONNECTION_COLORS`.
- `#008008` on this page is a pair id, not a success state. Failed runs stay a
  sentence.
- `#A600B8` as a stroke does not license a second `--press` fill.
