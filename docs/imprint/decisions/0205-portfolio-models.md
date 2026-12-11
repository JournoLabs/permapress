# 0205 — A portfolio holds PortfolioSections of PortfolioClips. A reorder is a change, and Publish carries edited children

- **Status** — Accepted
- **Date** — 2026-10-16
- **Argued in** — no study — Portfolio Phase 0 checks on the twin ("Spec: Portfolio — sections, clips and saved copies"); decided in review
- **Supersedes** — the sentence *“A PermaPress post joins a section through an Inclusion that pins a version”* in schema-gaps *Portfolio links*
- **Extends** — [0132](./0132-inclusion-needs-both-sides.md), [0134](./0134-inclusion-pins-a-version.md),
  [0197](./0197-portfolio-work-is-added-from-one-field.md)–[0202](./0202-an-item-opens-in-one-sheet.md)

## Context

0197–0202 decided what a portfolio shows; the model still had `Portfolio.links → Link` (`url`, `text`)
and nothing edits it. Phase 0 tested the Seed SDK against the design on the twin:

- A list relation keeps its order locally, on EAS and through `@seedprotocol/query`.
- Publishing an item also publishes related items that are still drafts, but not edits to related
  items that are already published ("Change request: publish edits to related items that are already published").
- The app's pending-change count sorts list ids before comparing, so a reorder alone isn't a change.
- `Number` attests as `uint8`, and `Text` has a 255-character default.
- Large files can't publish safely from the browser yet
  ("Change request: publishing a 40 MB file freezes the browser").

## Decision

**`Portfolio.sections` is an ordered list of `PortfolioSection`; each section's `clips` is an ordered
list of `PortfolioClip`; `Portfolio.featured` lists up to three clips. `links` and the unused `Link`
model go.** The properties are in "Spec: Portfolio — sections, clips and saved copies".

- **Names.** `PortfolioSection` and `PortfolioClip`, not `Section` and `Link`: a model name is a
  global EAS schema, and a clip is often not a link.
- **Your posts join through the clip.** A clip of kind `post` holds `post` (a relation to the Post)
  and `postVersion` (the version uid it pins, 0134). No Inclusion: a portfolio and its clips are
  always the same wallet's, which 0132 already counts as both sides agreeing.
- **Dimensions, durations and page counts are Text.** `Number` attests as `uint8`.
- **A reorder is a change.** `sections`, `clips` and `featured` are compared in order, so the head
  counts a reorder and Publish sends it. Other list properties keep comparing as sets.
- **Publish carries edited children.** The portfolio's change count and estimate include published
  sections and clips with pending edits, and Publish publishes them before the portfolio. This is
  app-side until the SDK can include them in one run.
- **Dropped files are capped** at the largest size Phase 0 shows publishes safely, refused above it
  with a sentence naming the limit, until the large-files handoff ships.

## Alternatives

- **An Inclusion per post.** Refused here: undesigned (open question 19), and unnecessary when both
  seeds are one wallet's.
- **A `position` number on each clip.** Not needed: list order survived every read in Phase 0.
- **Waiting for the SDK to publish edited children.** Refused: every edit after a first Publish
  would be silently left behind meanwhile.

## Consequences

- `seedSchema.json` changes in Phase 1; new ids come from `scripts/seed-schema-ids.mjs`, existing
  ids stay. `permapress-api` `services/feed-publish/seedSchema.json` gets the same models, keeping
  its own existing ids.
- `publishPendingPropertyValuesDiffer` gains a list of ordered list properties.
- A Phase 1 helper walks portfolio → sections → clips for edited published items.
