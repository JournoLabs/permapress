# 0082 — Public reads go through `@seedprotocol/query`

- **Status** — Accepted; the HTML render-key clause is **superseded by [0136](./0136-render-key-includes-the-publication.md)**
- **Date** — 2026-09-03
- **Argued in** — no study — decided in review (implements the read path assumed by
  [0049](./0049-pull-revalidation.md))
- **Supersedes** — the “read path that does not exist” consequence of
  [0049](./0049-pull-revalidation.md); the schema-gaps blockers for head-version and bare directory
  infrastructure

## Context

[0049](./0049-pull-revalidation.md) correctly refused to prerender from RSS and correctly required a
server-side EAS pull for head version and revocation. That pull was listed as missing. Seed now ships
`@seedprotocol/query`: remote assembly of Seed → Version → properties into canonical JSON, with
shared item and collection caching.

PermaPress should not grow a second GraphQL client that duplicates that work.

## Decision

**`apps/site` assembles public records only through `@seedprotocol/query`.**

```ts
import { initializeQueryPlatform, getSeed, queryBySchema } from '@seedprotocol/query'

await initializeQueryPlatform({ arweaveDomain: 'ar.seedprotocol.io' })
const post = await getSeed('0x...')
const { items } = await queryBySchema('post', { limit: 20 })
```

`SeedRecord` is the page input:

```ts
{
  seedUid: string
  schemaName: string
  attester?: string
  timeCreated: number
  versionUid: string
  data: Record<string, unknown>
}
```

**Two cache stacks stay separate:**

| owner | artifact | keying |
| --- | --- | --- |
| `@seedprotocol/query` | `SeedRecord` JSON | item by `seedUid` + options; collection by schema (TTL, refresh locks, incremental merge) |
| `apps/site` | HTML | pointer (seconds) + `hash(theme version + versionUid)` immutable, per [0049](./0049-pull-revalidation.md) |

Do not merge them. Query’s TTL on JSON is not a substitute for content-addressed HTML. Site does not
re-implement EAS assembly because a template changed.

[0050](./README.md) stands: the probe is still EAS-only; query is how the host probes. Push
invalidation remains an optional latency optimisation. Revoked seeds follow
[0081](./0081-revoked-is-host-404.md) (`getSeed` → `null` → 404).

## Alternatives

- **Site-local EAS GraphQL.** Rejected: duplicates query/feed assembly and drifts.
- **Prerender from RSS** ([0048](./0048-prerender-and-push.md)). Already rejected; RSS remains a
  convenience index, not the registry.
- **One cache for JSON and HTML.** Rejected: different lifetimes and keys ([0049](./0049-pull-revalidation.md),
  [0054](./0054-publication-page-is-a-live-index.md)).

## Consequences

- Schema-gaps “head version readable from a server” and “identity head from EAS” are closed as
  infrastructure. Listing *filters* (posts by publication, by author, has-at-least-one-post, sort by
  latest child) may still need query helpers or site-side filtering on `queryBySchema`.
- The version **list** for the record panel ([0094](./0094-record-is-asked-for.md)) remains a gap until query
  exposes more than the latest `versionUid`.
- HTML render key uses `SeedRecord.versionUid` as the attestation uid in [0049](./0049-pull-revalidation.md).
- Principle 52.
- Implementation-plan track D is gated on slug routing ([0083](./0083-slug-and-uid-trunc.md)) + HTML
  cache + media store, not on inventing a read path.
