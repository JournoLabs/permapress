# 0134 — Inclusion pins the version the owner read

- **Status** — Accepted
- **Date** — 2026-09-29
- **Argued in** — review of study 21 (§11 left the Inclusion schema open)
- **Supersedes** — —

## Context

A post is a seed with versions. The author can publish a new version at any time. If Inclusion named
only the seed, the title would vouch for text its owner never read. An owner who accepted a careful
piece on Tuesday could find a different piece under their masthead on Wednesday.

## Decision

**An Inclusion names a version uid. The title shows that version until its owner accepts a newer
one.**

- When the author publishes a newer version, the owner’s Posts row reads *{Author} published a
  newer version on {date}. The Ledger shows {date}.* with **Review update**.
- Review update opens the Review guest showing what changed (inserted text underlined in ink,
  removed text struck in `--ink-3`: no green, no red). **Accept this version** is the guest’s one
  `--press` and attests a new Inclusion that supersedes the old one. *Keep {date}* closes the guest.
- The author’s Publication row says which version each title shows.
- The owner’s own posts are not pinned: the owner controls both seeds, and the pointer follows the
  head version.
- `/posts/{slug}-{trunc}` always renders the head version.

## Alternatives

- **Inclusion names the seed; the title follows the head.** Rejected: the title vouches for text
  nobody at the title read.
- **A new version breaks Inclusion.** Rejected: fixing a typo would take the piece out of every
  title it is in.

## Consequences

- The render key for a title path is the pinned version, not the head
  ([0136](./0136-render-key-includes-the-publication.md)).
- The same post can show different text at `/posts/…` and under a title, and different text in two
  titles ([0135](./0135-a-post-may-be-in-many-titles.md)). What the reader is told about that is
  open question 20.
- Every Accept of an update is a run and an attestation. Frequent editors cost owners attestations.
