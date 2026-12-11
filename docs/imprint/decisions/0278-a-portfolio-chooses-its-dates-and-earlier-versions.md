# 0278 — A portfolio chooses which dates its head shows and whether its earlier versions show

- **Status** — Accepted; *The seal by the name still opens the record* and the *Hiding the seal too* alternative are **superseded by [0280](./0280-the-seal-leaves-the-name-on-public-pages.md)** (with *None* the dateline reads *The record*)
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-scroll.html`; decided in review
- **Supersedes** — —
- **Extends** — [0258](./0258-earlier-versions-is-an-attested-property.md), [0277](./0277-a-portfolio-opens-the-record-panel.md),
  [0208](./0208-portfolio-details-is-a-guest.md)

## Context

0277 prints a dateline and a history on every portfolio. Some authors want a plain profile page:
their work, without *Updated* under the name or a list of every change. Posts and titles already
choose whether earlier versions show (0258).

## Decision

**`Portfolio` gains two text properties, set in Details under *On the public page*, saved like any
field and in effect from the next Publish.**

- **`earlierVersions`:** `shown` or `hidden`, labelled *Earlier versions* with *Show on the public
  page* and *Hide from the public page*. Hidden works as on a post: the panel prints the current row
  and *Changed {n} times since {date}. Those versions are not shown on this site. Their attestations
  stay public.*
- **`dates`:** `both`, `published` or `none`, labelled *Dates under the name* with *Published and
  updated*, *Published only* and *None*. *None* drops the dateline. The seal by the name still opens
  the record.
- **Absent or unknown values** read as `shown` and `both`. A portfolio that never opens Details
  looks as 0277 draws it.
- **Both are read from the head,** never `asOf`.
- **A change to either is a Publish,** with its own row: *Changed the earlier versions setting*,
  *Changed the dates setting*. Neither counts toward *n*. Such a Publish moves *Updated*, because
  the record says the portfolio was published then.

## Alternatives

- **One *Simple page* switch.** Hides two different things behind one word; an author may want the
  dates without the history.
- **Hiding the seal too.** The seal is how a reader checks the page (principle 01). Not offered.
- **Off-chain settings.** Refused for posts in 0258, for the same reasons.

## Consequences

- Schema v7: `Portfolio.earlierVersions` and `Portfolio.dates`. `permapress-api`'s
  `services/feed-publish/seedSchema.json` gets the same properties, keeping its own ids.
- `string dates` is a new EAS schema; the next Turn on registers it. `string earlier_versions`
  exists from 0258.
- `EarlierVersionsField` takes `Portfolio`; a `PortfolioDatesField` sits beside it in Details.
- Whether a settings-only Publish should move *Updated* is open question 46.
