# 0358 — A list that prints post cards reads related seeds, and no bodies

- **Status** — Accepted
- **Date** — 2026-12-29
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Narrows** — [0243](./0243-a-post-seals-its-word-count.md)'s rule that lists that print cards read
  `postHeads()`; the rest of it stands

## Context

[0243](./0243-a-post-seals-its-word-count.md) has the lists that print cards read `postHeads()` and
load no bodies. When it was written, `postHeads()` differed from `allPosts()` only in leaving the
bodies out. A day later `postHeads()` also stopped expanding related seeds, because the directories
of titles and bylines, its only callers, need a post's `publication` and `authors` as uids and
nothing more.

A card prints the post's feature image, which is a related seed. Read as a uid it has no address, so
a card list built on `postHeads()` would lose its images.

## Decision

**Lists that print post cards read posts with `hydrateStorage: false` and `relations: 'expand'`.
Lists that print no card read `postHeads()`, with `relations: 'uids'`.**

In `packages/imprint/src/listings.ts`:

| list | read | related seeds |
| --- | --- | --- |
| `postDirectory`, `postsForIdentity` | `allPosts()` | expanded |
| `postsForPublication` | `everySeed`, by the title's wallet | expanded |
| directories of titles and bylines | `postHeads()` | uids |

None of them loads a post body.

## Alternatives

- **Card lists read `postHeads()`, as 0243 says.** Rejected: cards lose their feature images.
- **`postHeads()` expands related seeds again.** Rejected: the directories would fetch seeds they
  don't print.
- **Read uids, then fetch only the feature images with `getSeeds`.** Skips the related seeds a card
  doesn't print, but adds a second step that waits for the first. Not measured. It can replace the
  expanded read later without changing what a card shows.

## Consequences

- A card list also fetches related seeds its cards don't print.
- A new list picks its read by whether it prints cards. `allPosts()` no longer means posts with
  their bodies.
- 0243's `wordCount`, who seals it, and the card without a reading time are unchanged.
