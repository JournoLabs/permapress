# 0128 — A feed pipeline is a Django id; the publication uid is a field

- **Status** — Accepted
- **Date** — 2026-09-24
- **Argued in** — no study — decided in review (multiple maps per publication)
- **Supersedes** — [0110](./0110-feed-map-publication-is-a-name.md)’s “pipeline key remaining a seed uid” engineering item; [0089](./0089-compose-elsewhere-rss-is-premium.md) / [schema-gaps](../schema-gaps.md) “keyed by publication seed uid” for the **pipeline store only**
- **Extends** — [0089](./0089-compose-elsewhere-rss-is-premium.md), [0110](./0110-feed-map-publication-is-a-name.md), [0122](./0122-feed-map-publishes-the-title.md)

## Context

The pipeline store used the publication’s Seed uid as the primary key. One title could
have one map. *Map a feed* minted a new publication so a second feed would not overwrite
the first. The form URL was `/feeds/:publicationId`, so a saved map looked like an
attestation even though the map is not sealed.

[0110](./0110-feed-map-publication-is-a-name.md) left the uid key as an open engineering
item. Authors need several maps on one publication — typically a different feed each
time, sometimes later the same feed with a different map. Ingest still places posts by
publication uid ([0122](./0122-feed-map-publishes-the-title.md)). Theme overlay and
claim lookup stay keyed by that uid.

## Decision

**A feed pipeline has its own Django id. The publication seed uid is a required field
on that row, not the identity of the map.**

- One publication may have many pipelines. Do not unique-constrain `feedUrl` or
  `(publication, feedUrl)`.
- Ingest uniqueness stays `(pipeline, item_key)`. Do not dedupe by publication or feed.
  A later conditional-publish check may skip a run before `item_key` is written.
- Saved SPA URL is `/feeds/:pipelineId`. Unsaved maps are `/feeds/new` and
  `/feeds/draft/:draftId`. Do not put a Seed uid in the path.
- *Map a feed* opens a new map. Selecting a publication that already has a pipeline
  starts another; it does not jump to the existing one.
- Create still names a publication on that page ([0110](./0110-feed-map-publication-is-a-name.md)).
  Save / Turn on still publish unsealed title and identities on that page
  ([0122](./0122-feed-map-publishes-the-title.md)), then `POST` or `PUT` the pipeline.
- Pause / Turn on stay per pipeline. Disconnect automation stays wallet-wide
  ([0118](./0118-save-test-turn-on.md)).
- Theme overlay and `publicationSeedUid → claim` stay keyed by publication uid.

## Alternatives

Keep one pipeline per publication — refused; a second feed needed a second title.

Unique on `(publication, feedUrl)` — refused; the later same-feed / conditional-publish
path must stay open.

Seal the map on the publication record — already not decided in 0089; this record does
not reopen it.

A Seed-minted pipeline id — refused; the map is host operational config.

## Consequences

- `FeedPipeline.id` is the PK. `publication_seed_uid` is indexed, not unique.
- `POST /api/feeds/pipelines` creates. `GET`/`PUT` `/api/feeds/pipelines/:id` read and
  update. PUT does not create.
- List rows share a publication name; the feed URL remains the meta line.
- Drafts are keyed by a client draft id, not a publication id.
- No Seed SDK ask. `@seedprotocol/mapping` already takes a document plus sources.
- Ingest still writes `bag["publication"] = publication_seed_uid`.
