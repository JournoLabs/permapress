# 0135 — A post may be in many titles; the path picks the masthead; the home is the canonical

- **Status** — Accepted; the revoked-Inclusion row of *Routes* **superseded by
  [0238](./0238-a-title-that-lets-a-post-go-404s-it.md)**; the *attestation row* **superseded by
  [0252](./0252-the-record-panel-is-one-timeline.md)** (Inclusions become history rows)
- **Date** — 2026-09-29
- **Argued in** — no study — decided in review (study 21 said “one live Inclusion per
  publication/post pair” and did not follow it through)
- **Supersedes** — [0101](./0101-host-posts-have-a-path.md)’s *Routes* and *Cross-path
  resolution* tables (0101’s rule that a sealed post is always reachable on the host stands);
  the contents of [0094](./0094-record-is-asked-for.md)’s attestation row (its four-row ceiling
  stands)

## Context

Every accepted record assumes a post is in at most one title: `Post.publication` is a single
Relation; 0101 404s `/{pub}/{post}` for “other publication” and 301s `/posts/…` to *the* publication;
0041 and [0095](./0095-public-masthead.md) give a post one masthead. Inclusion
([0132](./0132-inclusion-needs-both-sides.md)) is one attestation per (publication, post), so
nothing stops two titles including the same piece. Under 0101 as written, one of them 404s its own
archive links.

## Decision

**A post may be in any number of titles. Each title renders it under its own masthead at its own
path. One URL is canonical: the author’s home.**

### Home

- The **home** is the post’s `publication` relation when that title is the author’s own (the same
  wallet attested both; 0132’s implicit Inclusion). Otherwise the home is
  `/posts/{postSlug}-{postTrunc}`.
- Every rendering of the post carries `<link rel="canonical">` to the home.
- The home never changes because a title included or removed the piece.

### Routes

| request | live state | response |
| --- | --- | --- |
| `/posts/{post}` | home is `/posts/…` | 200, host chrome |
| `/posts/{post}` | home is the author’s own title | **301** → `/{home}/{post}` |
| `/{pub}/{post}` | `pub` is the home, or has a live Inclusion | 200, `pub` chrome, the version `pub` pins ([0134](./0134-inclusion-pins-a-version.md)) |
| `/{pub}/{post}` | `pub` had an Inclusion, now revoked | **301** → home |
| `/{pub}/{post}` | never included | **404** |

`/posts/…` never redirects to a title that merely included the post.

### Chrome

- The masthead is the title in the path. The post still ends at the last sentence
  ([0094](./0094-record-is-asked-for.md)). No *Also in* band under the prose.
- The record panel’s **attestation row** lists the post’s attestation and then each live
  Inclusion: *In The Ledger · In Salt Line*, each a checkable link (seal blue, principle 08; an
  Inclusion is a record). Each title name also links to that title’s path for the post. This
  changes what the row holds, not 0094’s four-row ceiling.
- There is no *Originally published in*. The canonical does that job for machines. For readers,
  the home is listed first when it is a title.

### Authoring surfaces

- Details’ **Publication** row becomes a list. One line per title with its state: *In {title}*
  (seal), *Offered to {title}. Waiting.*, *{title} asked.* Then *Offer to another title*.
  *Not in a title.* when the list is empty.
- The Offer chooser leaves out titles the post is already in, already offered to, or that already
  answered it.
- Review shows *Also in {titles}* and *Also offered to {titles}* when true. An owner deciding on a
  piece should know.
- Leave and Remove act on one title at a time.

### Refused

**Exclusivity.** The network is open. “Only in my title” is a promise the product cannot keep, and
it may not offer an action it cannot perform. A title that wants first rights says so in its own
copy.

## Alternatives

- **One title per post, enforced by the host.** Rejected: the host can refuse to render, but a
  second Inclusion is still a fact on EAS. Pretending otherwise is a lie at the host.
- **Canonical = the first title to include.** Rejected: removal from that title would move the
  canonical, and search engines would chase it.
- **Canonical = the title in the path.** Rejected: duplicate content across titles, and the author
  loses the home they chose.
- **`Post.publication` becomes a list.** Rejected for now: the list would be the author’s claim
  again. Membership is Inclusion, and the single relation keeps meaning *home*.

## Consequences

- 0101’s route and cross-path tables are superseded by the table above.
- The render key must include the version of the title that supplies the masthead
  ([0136](./0136-render-key-includes-the-publication.md)).
- 0094’s attestation row lists Inclusions. Premium cannot restyle the panel
  ([0057](./0057-premium-restyles-this-page.md)).
- `Post.publication` now means **home**, and only a title the author owns. The Details picker already
  lists only owned titles.
- Directories ([0069](./0069-public-post-list.md)) list a post once, at its home, with no title
  kicker repeated per Inclusion.
