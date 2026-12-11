# 0109 — The feed map keeps the two-pane machine and is painted by the host

- **Status** — Accepted; **Connect-as-`--press` / page-order Connect verb superseded by [0118](./0118-save-test-turn-on.md)** (Save / Run test / Turn on); **two-pane / click-pair / connector clauses superseded by [0121](./0121-feed-map-is-property-rows.md)**; its single paper surface, for the Auto-publish page, **superseded by [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)** (steps on `--wash`, settings on paper, the post on a board)
- **Date** — 2026-09-18
- **Argued in** — study 17 §01–§03, §05–§07, §11
- **Supersedes** — —
- **Extends** — [0088](./0088-authoring-app-is-a-tool.md), [0089](./0089-compose-elsewhere-rss-is-premium.md)

## Context

0089 named the first premium surface and did not draw it. The shipped Feeds page wraps
`@seedprotocol/mapping` FieldMapper — the right interaction (two panes, click to pair,
connectors, Auto-map) — in the package’s self-contained dark theme: slate ground, blue
selection, amber hover, rainbow connectors that enter the seal band and reuse a publish
green and a warning yellow. The host also forces that machine into the 36rem / `max-w-3xl`
form measure, so the panes and lines collapse.

## Decision

**The two-pane mapper is the machine. Restyle it. Do not replace it.**

- Click-source-then-property, bezier connectors, Auto-map, JSON preview, and × to unpair
  stay. Dropdowns-per-field and a wizard are refused.
- The host paints the mapper. A dark island is not a tool treatment. Paper, Geist, hairline
  rows at radius zero. Selection is a 2px `--ink` line and `--press-soft` wash — not `--seal`.
- Pairing lines are `--ink-3`, `--ink` when the pair is hovered or active. Type is a mono
  word in `--ink-3`, not a hue chip. No connector rainbow. Publication accents stay on titles.
- Addressed fields (publication, feed URL, the inline name) stay on the 36rem form measure.
  The mapper may run to **56rem**. That exception is for this machine only.
- The page order is Publication, Feed, Map, Connect, Runs. Connect is the one `--press`
  fill. Auto-map, Load sample, New publication, Pause, and Disconnect are quiet. The pill
  does not become *Save & reconnect*; a fact names a live pipeline.

## Alternatives

Keep the dark island and restyle only the chrome — refused; the map is the picture.
Replace the mapper with dropdowns — refused; leftover source fields disappear.
A new connector palette, or `--pub-*` as pair ids — refused; the cards already name the
pair, and accents identify titles.

## Consequences

- `FeedsPage` overrides `.seed-field-mapper` (or a host className). Do not fork the package
  for a theme. A CSS-variable hook in `@seedprotocol/mapping` is welcome and not blocking.
- `PageContainer` on this route may be 56rem (`max-w-4xl`). Other forms stay `max-w-3xl`.
- Principles 56 and 58. 0089’s “do not draw a warning-yellow sync dashboard” stands.
