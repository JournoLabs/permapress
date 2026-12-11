# 0277 — A portfolio opens the record panel from its seal and dateline; a row is one Publish of the portfolio and its sections

- **Status** — Accepted; the seal by the name as a way into the record is **superseded by [0280](./0280-the-seal-leaves-the-name-on-public-pages.md)** (the dateline opens it); *Clip edits aren't rows* is **superseded by [0296](./0296-a-clip-edit-is-a-portfolio-publish.md)**
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-scroll.html`; decided in review
- **Supersedes** — —
- **Extends** — [0094](./0094-record-is-asked-for.md), [0252](./0252-the-record-panel-is-one-timeline.md),
  [0205](./0205-portfolio-models.md)

## Context

A portfolio's head prints the seal by its name, and the seal opened nothing. Post pages ask for the
record from the dateline (0094) and print it as one timeline (0252). Publication and identity pages
have no record panel, because the list under their head isn't part of their record (0054, 0062).
A portfolio differs: its sections and clips are seeds in its own lists, and its Publish sends them
(0205). Its history is a record a reader can check.

Query reads a changelog for one seed at a time. Reading every clip's would cost one EAS read per
clip on each render.

## Decision

**The portfolio page has the post page's record panel. The seal by the name and the dateline under
the description open it. Its history rows are the Publishes of the portfolio and its sections.**

- **The dateline** reads *Published {date} · Updated {date}*. *Published* is the first Publish,
  *Updated* the newest; *Updated* is left out while there has been one Publish. What it shows is a
  setting (0278).
- **The head** is the post's: Published, Seed, Signed by, Network.
- **History** reads the changelogs of the portfolio and of each section in its current list. Their
  property attestations are one Publish while each follows the last by 60 seconds or less and no
  seed attests a property twice (0257's rule, across seeds).
- **A collapsed row is named from what changed,** newest first:
  - a section added to `sections`: *Added the {name} section*; removed: *Removed a section*;
  - clips added to a section's `clips`: *Added {n} clips to {section}*; removed: *Removed {n} clips
    from {section}*; the same clips in a new order: *Reordered {section}*;
  - a section's `name`, `layout` or `order`: *Renamed {section}*, *Changed how {section} is shown*,
    *Changed the order of {section}*;
  - the portfolio's own properties by name, as a post's are: *Changed the name and description*.
  A section's first Publish is covered by *Added the … section*. The first row is *First sealed*.
- **An expanded row** prints the portfolio's Version, or says it shares the Version below; the
  portfolio's property attestations; the cover and logo files; then, under each section's name, its
  property attestations and the Seed attestation of each clip it added. More than three clips fold
  on a `<details>` with *Show all {n} clips*.
- **No *Read this version* or *What changed*.** An earlier portfolio is an `asOf` read of every
  section and clip, and a clip that is a post pins a version of its own (0211).
- **Clip edits aren't rows.** A Publish that changed only a clip's own fields leaves no row until
  Query can read changelogs for many seeds at once
  ("Ask: changelogs for many seeds in one read").

## Alternatives

- **No panel, as on publication and identity pages.** The seal would promise a check the page
  doesn't offer (principle 01).
- **Every clip's changelog.** One EAS read per clip per render; deferred to the handoff above.
- **A panel per section.** Sections are not pages; one timeline keeps one place to look.

## Consequences

- `@permapress/imprint` gains `portfolioPublishesFromChangelogs` beside the post grouping, and
  `@permapress/reader` a `PortfolioRecordPanel` beside `RecordPanel`, sharing its proof rows.
- The portfolio route reads one changelog per section plus the portfolio's, and the cover and logo
  Image seeds in one `getSeeds`. All EAS; no Arweave read. A failed read prints the head alone.
- Removed sections and clips are named only by count: their seeds aren't in the listing.
