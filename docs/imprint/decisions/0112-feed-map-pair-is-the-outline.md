# 0112 — A pair is the connector colour on both wells

- **Status** — Accepted; **pair-outline clauses for the shipping feed map superseded by [0121](./0121-feed-map-is-property-rows.md)**
- **Date** — 2026-09-18
- **Argued in** — study 17 §05–§06, revised after use
- **Supersedes** — the “Selection inside a well is `--press-soft` and a 1px `--ink` edge” clause of [0111](./0111-feed-map-pairing-is-chromatic.md)
- **Extends** — [0111](./0111-feed-map-pairing-is-chromatic.md)

## Context

0111 kept chromatic connectors and `--wash` wells, then marked the pending
source with `--press-soft` and a 1px `--ink` edge. FieldMapper also puts
`.active` on every property well while a source is waiting. The page filled
pink. Readers took that wash for “this pair exists.” The ink edge is the
wrong weight for a node that is only waiting.

A mapping already has a colour: the connector. The wells at each end should
say the same thing.

## Decision

**A pair is the connector colour, on the line and on both wells. No fill.**

- Mapped wells keep `--wash`. Their outline is the pair’s `--map-n`, 1px.
  No `--press-soft`. No `--ink` edge.
- An unmapped well stays 1px `--rule`. Hover is `--line`.
- The pending source — waiting for a property — is `--line` only, and only
  on that source. Property wells do not change while they wait.
- Hovering a pair thickens the line; the well outlines stay the pair colour.
- Connect is `--press` with **white** type. Host `color: inherit` on
  `button` may not steal it.

## Alternatives

`--press-soft` as “you are here” — refused after use; it looks like a mapped
state and floods the target column.
Ink edge for selection — refused; too heavy next to a coloured pair outline.
A second surround that boxes both wells as one shape — refused; the two
outlines plus the line already name the pair.

## Consequences

- Host CSS must not style `.fm-card.active` as a fill. The SDK uses that
  class on every target while a source is pending.
- Pair colour on wells is a host concern: FieldMapper does not expose pair
  ids. Set `data-pair` from the mapping index; do not take
  `CONNECTION_COLORS`.
- Principle 58 is rewritten. 0111’s hue list and well geometry stand.
