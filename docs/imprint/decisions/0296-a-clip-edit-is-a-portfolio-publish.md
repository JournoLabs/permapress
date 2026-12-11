# 0296 — A Publish that changed only a clip's own fields is a row in the portfolio's history

- **Status** — Proposed
- **Date** — 2026-11-10
- **Argued in** — no study; decided in review, against `@seedprotocol/query` 0.8.2
- **Supersedes** — the *Clip edits aren't rows* clause of [0277](./0277-a-portfolio-opens-the-record-panel.md)
- **Extends** — [0277](./0277-a-portfolio-opens-the-record-panel.md)

## Context

0277 left clip edits out of a portfolio's record panel: reading each clip's changelog cost one EAS
read per clip per render, so a Publish that changed only a clip's title, note or file left no row.
Seed 0.8.2 (`eb4cc6db`) gives `getSeeds` `include: 'changelog'` and `changelog`, building every
seed's changelog from one request for the properties of all their Versions
("Ask: changelogs for many seeds in one read").

## Decision

**The portfolio route reads the changelogs of the portfolio, each section in its current list and
each clip it lists today (Featured and every section) in one `getSeeds`. Clip attestations join
Publishes by 0277's rule, and a Publish that changed only clips is a row.**

- **Grouping** is 0277's: a property attestation of any of these seeds joins the Publish while it
  follows the last by 60 seconds or less and no seed attests a property twice.
- **A clip's first attestations are its creation,** not an edit. *Added {n} clips to {section}*, or
  *First sealed*, already covers them.
- **A collapsed row** names later clip attestations *Edited “{title}”* for one clip with a title
  today, *Edited a clip* for one without, and *Edited {n} clips* for more. They join the row's other
  changes: *Edited “Tide tables” and changed the description*.
- **An expanded row** prints, after its sections, each edited clip's title (or *A clip*) and the
  property attestations this Publish made on it.
- **A clip edit counts as a change** in *Changed {n} times* (0278), even in a Publish that also
  changed a display setting.
- **A failed read is an empty history,** as in 0277: one read now covers every seed, so it fails or
  succeeds whole. A seed the read leaves out has no entries.

## Alternatives

- **One `getSeed` per clip.** What 0277 rejected; still one EAS read per clip per render.
- **Fold clip edits into the section that lists them.** A clip can be in Featured and in several
  sections, and its fields are its own, so it is named on its own.
- **Read changelogs only for the clips a page shows.** Every listed clip is shown; there is nothing
  to leave out.

## Consequences

- `portfolioPublishesFromChangelogs` takes `clips` and returns `editedClips` on each Publish;
  `PortfolioRecordPanel` prints them. `siteGetSeeds` passes `include`, `changelog` and `relations`.
- The portfolio route makes one changelog read instead of one per section plus the portfolio's.
  The read is larger: it carries every Version's properties of every listed clip.
- Removed clips are still named only by count, and their later edits leave no row: their seeds
  aren't in the listing. A clip that is a post shows its own fields' edits, not the post's.
