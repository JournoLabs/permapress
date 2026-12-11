# 0069 — The public post list is a directory of sealed records

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 13 §07
- **Supersedes** — —

## Context

Study 10 designed the article and refused a cross-network "related" on it ([0047](./README.md)).
Studies 11 and 12 gave the host directories of titles and bylines. A stranger at
`permapress.xyz` can now find offices and names, and still cannot find the writing without
already knowing which to open.

Ghost has no host-level list of posts because Ghost is not a host. Substack has Notes and
Discover instead — a social feed and a marketplace of publications — because the product is
attention. PermaPress is a host. Every sealed post already shares an origin.

## Decision

The public list lives at `permapress.xyz/posts`.

**A directory of posts is not a publication. Cards, not rows. The three host directories do
not mix.**

The card is study 10's reader card, with the publication in the kicker:

- publication name in its accent · seal date · reading time
- title at 17/700
- summary at 14.5 / `--ink-2`
- feature image after the summary if it exists, inset, 16:9, radius 16

Author is out of the card. Likes, comments, views, pins and drafts are out. Sort is newest
sealed first. Unknown and known titles sit in the same list. A retracted post is omitted
until open question #7 lands. Empty host: *No posts sealed yet*. Chrome is wordmark · global
RSS · Sign in. The footer names the renderer and does not repeat the wordmark.

Media may change a card's height, never where the title starts. Casper Classic (featured
large if imaged, then a grid) is refused for this page.

## Alternatives

- **Don't build it** (Ghost). Rejected: PermaPress is a host. Not indexing the writing is
  how a publishing network looks like a phone book of offices.
- **Casper Classic.** Rejected: an image post and a text-only post must start their titles
  in the same place.
- **Substack's archive row** (title, likes, comments). Rejected: [0047](./README.md).
- **Study 01 scan rows.** Rejected: a row is an address; a post is a document. [0003](./README.md).

## Consequences

- Needs a directory read the renderer does not have. See [`schema-gaps.md`](../schema-gaps.md).
- Search is still open on all three directories; adding a box here first would make writing
  searchable and titles and bylines not.
- Principle 40.
- [0063](./0063-wordmark-owns-host-pages.md) now covers three directories, not two.
