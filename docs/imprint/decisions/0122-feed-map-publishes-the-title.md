# 0122 — Draft records created on the feed map are published on that page

- **Status** — Accepted
- **Date** — 2026-09-23
- **Argued in** — no study — decided in review (first-run feed map: when the title and byline are published)
- **Supersedes** — [0110](./0110-feed-map-publication-is-a-name.md)’s “state the fact and a quiet way to open the publication” as the only path to a seed uid; [0118](./0118-save-test-turn-on.md)’s “Save / Turn on wait for a seed uid” withhold; principle 57’s withhold clause
- **Extends** — [0110](./0110-feed-map-publication-is-a-name.md), [0118](./0118-save-test-turn-on.md), [0076](./0076-publish-is-the-only-commit.md), [0077](./0077-publish-starts-a-run.md)

## Context

A first-time author can name a publication on the feed map, map a feed, and Run test
without sealing anything. That is correct ([0110](./0110-feed-map-publication-is-a-name.md),
[0118](./0118-save-test-turn-on.md)). They then want to Save or Turn on. Auto-published
posts attach via the publication’s seed uid. A local draft has no uid, so ingest cannot
place posts in that title.

The same hole exists for authors. `Post.authors` is a list of relations to Identity, not
a string. Mapping RSS `author` → `authors` does not write a byline. Ingest needs a sealed
identity uid.

0110 and 0118 withheld Save / Turn on and sent the author to publication manage:
*Publish {name} to save this feed.* That states a fact and offers an action the page
refuses to perform ([principles](../principles.md) 13 and 15). Silently publishing a
name so the API is happy was already refused (0110 / 0076). That refusal stays.

## Decision

**Draft records created on the feed map — the publication and any identities the map binds — are published on that page, at Save or Turn on, after one confirm that lists them. The author does not leave.**

- **Create** still writes a local seed and stays. A name is enough. Do not seal at Create.
  Do not mention Publish yet.
- **Run test** still must not seal ([0118](./0118-save-test-turn-on.md)).
- Draw **Save** and **Turn on** once the map can persist: a named publication, at least
  one mapping, and authors either unmapped or bound to an identity. Do not withhold
  them for lack of a seed uid.
- Clicking either opens **one** paper confirm. The dialog lists every selected draft
  that still has no `seedUid` (publication and identities). Already-sealed names are
  omitted. If the list is empty, no records confirm (Turn on only enrolls).
- Confirm titles: *Publish {name}…* when one record; *Publish {n} records…* when more.
  Actions: **Publish and save** / **Publish and turn on**. This is not a new “batch
  publish” product. It is the existing irreversible confirm growing a list.
- After confirm, run **each snapshot in sequence** on this page. The commit slot names
  the current one ([0077](./0077-publish-starts-a-run.md)): *{i} of {n} · {name} ·
  Uploading*. Do not invent a single combined run. Do not put these in the feed Runs
  list. The first of these runs also deploys the managed account.
- On success, each name wears the seal. Then: Save upserts the pipeline paused; Turn on
  enrolls publish automation and sets `enabled: true`. The author stays on the map.
  Turn on does not backfill existing feed items ([0118](./0118-save-test-turn-on.md)).

## Alternatives

Silent publish at Create — refused; Publish is still the only commit of a snapshot
([0076](./0076-publish-is-the-only-commit.md)).

Keep the bounce to manage — refused; manage is the wrong job; the page offers an
action it will not perform.

Two confirms (title, then identity) — refused; a wizard. One list.

Publish the identity as soon as it is named — refused; two moments, two waits,
mid-mapping. Same path for both.

A fourth commit verb, Publish {name}, as the `--press` — refused; Save / Turn on
already name the intent.

Auto Turn on after a Save-triggered publish — refused; Save means paused.

Seal the sample as the first post — refused; Run test must not seal.

## Consequences

- Principle 57 rewritten: withhold is retired; the confirm is the path to a uid.
- `FeedMapPage` draws Save / Turn on for a named draft, confirms, then sequential
  `usePublishHandler` / Seed snapshot runs, then the existing upsert.
- Lookup refs swap `seedLocalId` → `seedUid` after first seal, before the pipeline
  write. Ingest still keys posts by publication seed uid.
- *Publish a post once, then turn the feed on* retires; the first title or identity
  snapshot deploys the managed account.
