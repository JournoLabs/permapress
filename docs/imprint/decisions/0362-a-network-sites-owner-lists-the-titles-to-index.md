# 0362 — A network site's owner lists the titles to index

- **Status** — Accepted
- **Date** — 2026-12-30
- **Argued in** — no study — decided in review
- **Supersedes** — [0357](./0357-a-reader-shows-the-network-or-the-titles-its-owner-lists.md), its
  *every page unless the owner sets `SITE_INDEX=on`*
- **Extends** — 0357, [0361](./0361-a-title-names-its-own-site-as-the-original.md) (which site has the
  original)

## Context

An owner can show the whole network on the domain where their own titles are the originals. With
`SITE_INDEX` off, search engines index none of it, their titles included. With it on, they index a
copy of everyone's posts.

A title's `homeAddress` (0361) looks like it answers which titles are the owner's, but anyone can
publish a title that names someone else's address. Their posts would then be indexed under that
person's domain.

## Decision

**`SITE_INDEX` on a `network` site takes `on`, `off`, or the full record IDs of the titles to index,
with commas between them.**

- With IDs, the pages of those titles and of the posts in them (0132), earlier versions included, may
  be indexed. Every other page asks not to be.
- `homeAddress` has no part in it.
- Any other value stops the start, and so does an ID that is also in `SITE_HIDDEN`. `SITE_INDEX` stays
  refused on a `titles` site.

## Alternatives

- **Indexing titles whose `homeAddress` is this site.** Refused: a stranger's title that claims the
  address would be indexed under the owner's domain, and the owner would have to find and hide it.
- **A setting of its own for the list.** Refused: two settings could disagree about one question.

## Consequences

- The owner adds each new title's ID by hand, and a change needs a restart, as every setting does (0357).
- People's pages and portfolios on such a site aren't indexed, the owner's own included.
