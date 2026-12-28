# 0083 — Slug is a sealed field; the URL disambiguates with a truncated seed uid

- **Status** — Accepted; the pointer-store consequence narrowed by [0281](./0281-a-handle-is-a-short-address-the-account-holds.md); step 4's *may 301 … or 404* **superseded by [0289](./0289-a-stale-slug-301s.md)** (a stale slug 301s)
- **Date** — 2026-09-03
- **Argued in** — no study — decided in review (raised in studies 04 §09, 10 §12, 14 §09)
- **Supersedes** — the schema-gaps blocker for `slug` on Publication and Post; closes the “until
  `slug` exists” proviso of [0075](./0075-address-is-public-path.md)

## Context

Every public route since study 04 has leaned on a human address. The model had only a free-text
`url`. Study 04 required either a real slug with a claim, or that the row stop presenting the address
as authoritative. `slug` is now a text property on Publication, Post, and Identity in
`seedSchema.json`.

Slug alone is not unique on an open network. Two titles can seal `the-ledger`. A host-only uniqueness
registry would contradict [0055](./0055-claim-fails-open.md)’s open-network rule. The seed uid is the
one identifier the product can prove; a short prefix of it disambiguates without making the path
unreadable.

## Decision

**`slug` is sealed with the record. Public paths always include a truncated seed uid.**

### Truncation

- Take the seed uid, strip a leading `0x` if present, lowercase.
- Use the **first 8 hex characters** as `trunc`.
- Display form: `{slug}-{trunc}` (hyphen separator).

### Routes

| page | path |
| --- | --- |
| publication | `/{pubSlug}-{pubTrunc}` |
| post | `/{pubSlug}-{pubTrunc}/{postSlug}-{postTrunc}` |
| post version | `/{pubSlug}-{pubTrunc}/{postSlug}-{postTrunc}/v/{versionUid}` ([0051](./README.md)) |
| identity | see [0084](./0084-identity-url-slug-trunc.md) |

Reserved first segments (`publications`, `identities`, `posts`, and marketing) are not publication
slugs; the router matches them before the publication namespace.

### Resolution

1. Parse `trunc` from the path segment.
2. Resolve to a full seed uid (reconstruct when the prefix uniquely identifies a known seed, or via a
   query helper keyed by uid prefix — **not** via a PermaPress-only slug registry as the sole source
   of truth).
3. `getSeed(seedUid)` ([0082](./0082-public-reads-via-query.md)). If `null`, 404 ([0081](./0081-revoked-is-host-404.md)).
4. Optionally verify `data.slug` matches the path slug; mismatch may 301 to the canonical
   `{currentSlug}-{trunc}` or 404. Prefer 301 when the trunc still identifies the seed.

Slug may change after seal. The trunc keeps the seed findable; the pointer layer in
[0049](./0049-pull-revalidation.md) revalidates. Full seed uid remains canonical in the colophon, EAS
links, and any `/identities/{seedUid}` alias ([0084](./0084-identity-url-slug-trunc.md)).

The publication address field ([0075](./0075-address-is-public-path.md)) edits `slug`. It must not
pretend free-text `url` is the public path.

## Alternatives

- **Slug-only URLs with exclusive claim.** Rejected: needs a registry; fights open-network titles.
- **Uid-only paths forever.** Rejected: study 04’s address row and every public mock use a readable
  path.
- **Trunc only on collision.** Rejected: unstable URLs when a second sealer appears; always-on trunc
  is boring and correct.

## Consequences

- Schema-gaps `slug` entries for Publication and Post are closed. Identity slug routing is [0084](./0084-identity-url-slug-trunc.md).
- [0075](./0075-address-is-public-path.md)’s schema proviso is satisfied; wire the form to `slug`.
- Engineering must not invent a second pointer store that trusts slug without trunc.
- Accent and other display gaps are unchanged.
