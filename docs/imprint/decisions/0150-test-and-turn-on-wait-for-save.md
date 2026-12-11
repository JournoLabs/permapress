# 0150 — Run test and Turn on wait for Save

- **Status** — Accepted
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (local end-to-end walk,
  "Design: Auto-publish end to end, locally")
- **Supersedes** — [0122](./0122-feed-map-publishes-the-title.md)’s “at Save **or Turn on**”
  for draft records, and the first-publish QA’s Path B (Turn on from a fresh draft)
- **Extends** — [0118](./0118-save-test-turn-on.md)

## Context

The server's Run test reads the **saved** map and When (`POST /pipelines/:id/test`). With
unsaved edits on the page, Run test answered for a map the author was no longer looking at.
Turn on sent the page's current map, so an author could turn on a map that no test had
seen. 0118 named the order Save → Run test → Turn on but nothing held the author to it.

## Decision

**Run test and Turn on are disabled whenever the page differs from the last Save.**

- Never saved, or the feed, the publication, the map or When differs from the stored
  pipeline: both verbs are drawn disabled. Save stays enabled.
- The commit row says why, in `--ink-3`, and both disabled verbs point at it with
  `aria-describedby`:
  - never saved: *Save first. Run test and Turn on use the saved map.*
  - edited: *Save first: {the feed, the map and When} {has|have} changed since the last
    save. Run test and Turn on use the saved map.*
- “Differs” is compared after the server's normalization (derive and assemble defaults,
  trimmed lookup entries, row order), so a fresh Save never reads as unsaved.
  `unsavedFeedMapParts` in `feedMapDraft.ts`.
- Draft records (publication, identities) are therefore published at Save only. Turn on
  never publishes them.

## Alternatives

- **Turn on saves and turns on in one step** (today's Path B). Refused: it turns on a map
  no test has seen.
- **Run test sends the unsaved map** ("Spec: Auto-publish — test it before it runs"
  Phase 2a). Not built. If it lands, Run test can stop waiting for Save; Turn on still waits,
  because Turn on is what the server runs.
- **Local Run test before the first Save** (browser composition). Refused for now: it
  answers for the page, not the pipeline, and 0145 was already going to stop it unlocking
  Turn on.

## Consequences

- A brand-new Auto-publish needs Save before anything can be tested. One more click on the
  happy path.
- While on, an edit disables Run test until Save, and Save still pauses (0118). Phase 3's
  live draft replaces this for live pipelines.
- The 0145 gate (*a current server test, no held item, at least one publish*) builds on this:
  Turn on stays disabled until the page is saved **and** that save has been tested.
