# 0129 — The estimate is a fact beside Publish

- **Status** — Accepted; two-decimal clause superseded by [0131](./0131-sub-cent-uses-enough-decimals.md)
- **Date** — 2026-09-25
- **Argued in** — study 22
- **Supersedes** — —
- **Extends** — [0076](./0076-publish-is-the-only-commit.md), [0077](./0077-publish-starts-a-run.md), [0097](./0097-more-opens-a-menu.md)

## Context

`@seedprotocol/publish` can quote a snapshot before it leaves: USD for storage and
attestation, gated by who pays, with a watcher that idles 15 seconds after edits and
reprices markets every 60. Publish already costs money. The head had no place for that
fact. Putting a live ticker on the verb, or hiding the quote because it might flicker,
treats a drawing problem as a preference and a price tag as the commit.

## Decision

**The estimate is a fact about this snapshot. It lives with Publish. When Publish
leaves, it leaves.**

- **`$0.12`** in `--ink-3`, 12.5px, tabular figures, two decimals, left of the pill
  (after Details). The dollars are the control. Clicking them opens a paper panel:
  About $0.12; Storage · bytes · $; Record · $ or *Covered*; then *Estimate. Markets
  move.* If stale: *Editing — updates when you pause.*
- The headline is **what they pay**, not `totalUsd`. A covered leg is omitted from
  the dollars and named Covered in the panel. `$0.00`, first load, and a failed quote
  with no last number omit the fact.
- Stillness is specification: keep the last number while stale; reserved width; no
  shimmer; market ticks that stay in the same cents are silent. Hide estimate lives
  in More, per device. Default is shown.
- On press, freeze the number that was showing. The inspector may say *This run ·
  $0.12*. Do not watch prices during the run.
- A confirm that already exists may take one sentence (*About $0.18 to publish
  these.* / *About $0.21 to publish a full snapshot.*). Ordinary Publish does not
  grow a dialog. A mapped feed does not get a forecast.

## Alternatives

- **On the pill / chevron split.** Refused; study 14 already refused the split.
  A price tag on `--press` makes every commit look like checkout.
- **A Cost guest.** Refused; Details and Runs already spend that budget. Two rows
  do not get a door.
- **Only in a confirm.** Refused as the home; that is how you discover a 4 MB
  photograph after you have decided. Legal as a line on a confirm that already
  had to exist.
- **A live ticker you dismiss with an ×.** Refused. Chrome on a fact. Hide is a
  named verb in More, not how the number stays still.

## Consequences

- Principle 68. 0076 / 0077 / 0097 are not rewritten.
- The run chip replaces Publish and the quote together. History without a frozen
  snapshot omits *This run*.
- Plan (0124) is unchanged. Turn on does not grow a ticker.
- The $0.00-omits and covered-leg-hides-dollars clauses are narrowed by
  [0130](./0130-covered-still-names-the-dollars.md).
