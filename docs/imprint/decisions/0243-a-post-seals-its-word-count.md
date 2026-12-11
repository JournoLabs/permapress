# 0243 — A post seals its word count when it is published, so lists don't load bodies

- **Status** — Accepted
- **Date** — 2026-10-28
- **Argued in** — no study — profiling `/posts` on a cache miss
- **Supersedes** — —
- **Narrows** — [0069](./0069-public-post-list.md)'s kicker: reading time only when the post has
  sealed a word count
- **Extends** — principle 14,
  [0082](./0082-public-reads-via-query.md), [0177](./0177-the-archive-is-written-by-the-spec.md),
  [0211](./0211-a-pin-is-a-version-and-a-time.md)

## Context

A post card prints *N min read* ([0069](./0069-public-post-list.md)), and principle 14 allows it
because it is computed from the body. `postHeadFields` in `packages/imprint/src/postFields.ts`
counts the words from the archive's `e-content` on, tags stripped, and `readingTimeMinutes`
divides by 220.

So every list that prints cards reads every body. `postDirectory`, `postsForPublication` and
`postsForIdentity` in `packages/imprint/src/listings.ts` call `allPosts()`, which is
`queryBySchema('post', { hydrateStorage: true })`. On permapress.xyz that is 148 archives, about
14 MB, some carrying megabyte images inlined as data URIs. Counting with a regex instead of parsing
removed 4.3 s of an 18 s render, but loading the bodies remains: Seed's processing of them, the
garbage they leave, and a 7.7 s cold directory step on a fresh Vercel instance. The directories of
titles and bylines already read `postHeads()` (`hydrateStorage: false`) because they print no card.

A body on Arweave is content-addressed, so the word count of a given `html` never changes. It can be
computed once, by whoever writes the `html`, and sealed beside it.

Loading reading times in the browser after the page renders was ruled out: the kicker would change
after load, against principle 83 and [0164](./0164-loading-never-replaces-content.md).

## Decision

**Post gains `wordCount`, a `number` property. Whoever publishes a Post's `html` publishes its
`wordCount` in the same Publish. Lists that print cards read `postHeads()` and take reading time
from `wordCount`. A card whose post has no `wordCount` prints no reading time.**

Reading time is a convenience, not part of what PermaPress offers, so nothing goes out of its way to
keep it on every card: no body is loaded for it and no post is published again for it.

- **The value is words, not minutes.** 220 words a minute is typesetting, part of the theme
  version; changing it must not need a re-seal. `wordCount` is also schema.org's name for the same
  thing on `Article`.
- **What is counted** is what `postHeadFields` counts today: the archive from its first `e-content`
  element on (or the whole document without its `<head>` when there is none), tags stripped, split
  on whitespace. `@permapress/imprint` exports that count as one function, `postWordCount(html)`,
  and `readingText` and the reading-time label use it. The publish paths and the reader use the same
  function, so a sealed count and a recount agree.
- **A post with no `html` seals no `wordCount`,** so its card prints no reading time.
- **Who computes it:**
  - **The authoring app:** `assemblePostArchive` in `packages/app/src/helpers/postArchive.ts`, which
    is PostEditPage's `beforePublish` and runs before every Publish of a Post, sets `wordCount` from
    the archive it has just assembled. It is the app's only Post publish path.
  - **Auto-publish:** the `feed-publish` sidecar in `permapress-api`, in `publishPropertyBag`, sets
    `wordCount` from `bag.html` before `Item.create`. Every server Publish passes there, whether the
    `html` was assembled by feed-ingest's `/archive` or mapped straight from a source. The sidecar
    gets the function as generated code from `packages/imprint`, the way feed-ingest gets
    `archive.generated.js` ([0177](./0177-the-archive-is-written-by-the-spec.md)).
  - `wordCount` is never a feed map target. `POST_FEED_MAP_TARGETS` in
    `packages/app/src/helpers/postFeedMapTargets.ts` is a hand-written list and stays without it,
    so no source can map a number into it, and the sidecar overwrites any value a bag carries.
- **A `patch` Publish carries it.** The body and its count change in the same Publish, so a pinned
  read ([0211](./0211-a-pin-is-a-version-and-a-time.md)) gets the count of the body it pins. A
  Publish whose body didn't change computes the same count.
- **Reading it:** `postDirectory`, `postsForPublication` and `postsForIdentity` read `postHeads()`
  and hydrate nothing. A card takes `wordCount` when it is a non-negative integer (query returns it
  as a decimal string, per SDK ADR 0010); otherwise its kicker is the publication and the date, with
  no reading-time segment. Without hydration `data.html` holds a storage id, not a document, so
  the card never counts it. The kicker is drawn from the first render either way, so nothing moves
  (principle 83). This narrows [0069](./0069-public-post-list.md)'s kicker: reading time is
  printed when it is known.
- **No backfill.** Posts published before the field get a `wordCount` when their author next
  publishes them for their own reasons. Nothing re-publishes a post to add one, Auto-publish
  included.
- **The post page still counts the body it renders.** It has the body already, and a page that
  shows *N min read* over the text it prints is the case principle 14 describes. A post whose
  attester sealed a wrong count, with another Seed client say, shows one reading time on its card
  and another on its page. The card trusts the post's attester, as it does for the title and
  summary.

## Alternatives

- **Seal minutes instead of words.** Rejected: binds a typesetting choice to the record.
- **Compute in the browser after load.** Rejected in Context: the kicker would change after the page
  is drawn.
- **Fall back to the body for a post with no `wordCount`.** Keeps reading time on every card, but
  every post published before the field keeps today's cost, all 148 on permapress.xyz, until each
  is published again. Rejected: reading time isn't worth that.
- **Backfill by re-publishing.** PermaPress can't attest onto another wallet's seed, and for posts
  Auto-publish holds a grant for, a `patch` Publish adding only `wordCount` would move each post's
  newest attestation time and every render key naming it (0211). Rejected for the same reason.
- **Compute it in the SDK**, as metadata on an `Html` property's storage. Every Seed client would
  then get it, but a word count of an h-entry's `e-content` is PermaPress's definition, not Seed's.
  Not proposed.
- **A host-side cache of counts keyed by version and time.** Correct, since the body is immutable,
  but Phase 1 has no KV store (AGENTS.md), and a cold instance would still read every body once.

## Consequences

- **Repos:** this one (`packages/app/seedSchema.json` schema v6 with a new property id from
  `scripts/seed-schema-ids.mjs`, `scripts/seed-schema-versions.json`, `postArchive.ts`,
  `packages/imprint` `postFields.ts`, `readingTime.ts` and `listings.ts`,
  and their tests) and `permapress-api` (`services/feed-publish/seedSchema.json` kept identical,
  the sidecar, a generated `wordCount` module and its regeneration check). The Seed SDK does not
  change: `Number` publishes as `string <name>` since SDK 0.7.5 (SDK ADR 0010), and PermaPress
  is on 0.7.12.
- **Order:** the two publish paths and the read change are independent. The read change can ship
  first; cards then print no reading time until posts carry the field.
- A Publish that changes the body writes one more attestation, `string word_count`, and the first
  Publish on each chain registers that EAS schema. Plan ([0236](./0236-plan-prints-no-count.md))
  lists it with the other attestations.
- The authoring app's Preview ([0188](./0188-manage-pages-offer-preview.md)) binds the same listings
  and gets the same saving.
- Card lists stop loading bodies as soon as the read change ships. Every post published before the
  field loses the reading time on its card (all 148 on permapress.xyz today) and keeps it on its
  page.
- Principle 14's reason stands: the count is still computed from the body, once, at Publish.
