# 0066 — The public identity list is a directory of bylines, not a graph

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 12 §10
- **Supersedes** — —

## Context

Study 02 designed the in-app identity rows and left Discover. Study 09 corrected those rows (removed
the invented ENS, moved the seal onto the name, derived the count). The app ships the network list
as 64px cards with a seed `pubDate` and a bio. The public web tier has no index of bylines at all.

Twitter, Mastodon, Lens and Bluesky do not have this page — they have search and suggested follows.
njump does not have it either, because Nostr is not a host. PermaPress is a host. Every identity
already shares an origin. The directory is the index of the bylines on this host.

## Decision

The public list lives at `permapress.xyz/identities`.

**A directory of identities is not an identity. Empty attested names are omitted: a directory of
bylines a stranger can read.**

The row is study 09's corrected geometry plus recency of work:

- 40px circle (portrait or initials)
- name, seal at 15px
- publications, then one clamped line of bio
- right-hand fact: date of the latest sealed post this identity signed — not the identity seed's
  attestation date

An attested identity with zero sealed posts does not appear; its URL still resolves, with *No posts
sealed yet*. Unknown and known names sit in the same list, in the same row. No follower counts, no
Follow on the row, no uid in the meta line. Sort is most recently sealed post. Chrome is wordmark ·
Sign in. The footer names the renderer and does not repeat the wordmark.

Circles and squares do not share a list. `/identities` is not mixed into `/publications`.

## Alternatives

- **Avatar tiles** (explore grid minus Follow). Rejected: a tile with no work in it is a face, and
  the only ranking it can carry is a follower score.
- **The shipped network card.** Rejected: media radius on a circle, the wrong date, no work in the
  row.
- **Publication-list rows with a circle.** Almost — a publication *is* an address, so 0061 put the
  address in the meta line. An identity is a name. Until a handle exists, the uid is not a scan
  target.

## Consequences

- Needs a directory read the renderer does not have. See [`schema-gaps.md`](../schema-gaps.md).
- Search is still open; see study 12 §12, same item as study 11 §15.
- Principle 39.
