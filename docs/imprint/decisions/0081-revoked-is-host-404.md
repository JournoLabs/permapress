# 0081 — A revoked seed is a host 404

- **Status** — Accepted; the vocabulary paragraph is **superseded by [0085](./0085-publish-unpublish.md)**. The 404 stands.
- **Date** — 2026-09-03
- **Argued in** — no study — decided in review (raised in study 10 §13)
- **Supersedes** — the open display question in study 10 §13 /
  [`open-questions.md`](../open-questions.md) #7; the “omit until #7”
  holding line in [0069](./0069-public-post-list.md)

## Context

Study 10 explained how the page *learns* about a revocation — the same EAS pull that finds a new
version finds a withdrawal — but left what to *show* open. The preferred sketch was the last sealed
version with a colophon line naming the withdrawal, on the grounds that a 404 is a claim the network
disproves: the bytes remain on Arweave.

Phase 1 chooses the Ghost / Substack behaviour instead: when a publisher revokes, the host stops
serving the page. `@seedprotocol/query`'s `getSeed` already excludes revoked attestations
(`withExcludeRevokedFilter`) and returns `null`, which maps cleanly to 404. Building a withdrawn
document page would fight the read path we are adopting.

## Decision

**When a seed is revoked, the host public page returns 404.** Directories and live-index archives
omit it. Negative-cache the miss like any other unknown pointer ([0049](./0049-pull-revalidation.md)).

This is a **host** response. It does not claim the network never held the record. Arweave bytes and
the EAS revocation flag remain. A later decision may restore a withdrawn document page; until then,
absence is the product.

**Vocabulary:** UI, empty states, and error copy still obey [0033](./0033-deletion-vocabulary.md).
The word *Unpublish* does not appear. Prefer *revoked*, *withdrawn*, or *Retract* for the author
action when that UI exists. Seed’s `item.unpublish()` method name is an SDK detail, not product copy.

## Alternatives

- **Last sealed version + colophon withdrawal line** (study 10’s preference). Deferred: honest about
  the network, more product surface, and fights `getSeed`’s exclude-revoked default. May supersede
  this record later.
- **Treat router-miss and revocation-miss as different HTML.** Rejected for Phase 1: both are 404;
  the negative cache does not need two shapes.

## Consequences

- Open question #7 is closed.
- [0069](./0069-public-post-list.md)’s “omitted until #7” becomes simply: revoked posts are omitted.
- Principle 51.
- Author-facing *Retract* UI remains open question #6.
