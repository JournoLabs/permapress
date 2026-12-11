# 0054 — The public publication page is a live index, defaulted to Imprint

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 11 §01, §05, §11
- **Supersedes** — —

## Context

Study 10 linked to `permapress.xyz/{publication}` twice and left the page undesigned. A post page is
a view of one sealed record. A publication page is not: the publication *record* is a sealed seed,
but the list under it is every sealed post that currently points here. Caching that URL as if it
were a sealed document is how a publication shows last month's posts for a week.

Separately, PermaPress owns the layout for any publication that is not a premium subscriber's, and
premium subscribers get editing tools that alter layout and styling. The default has to be a real
homepage, not a waiting room.

## Decision

**The publication page is a live index of sealed records. It may never be cached as if it were one
of them.**

The default layout — served for every unknown publication and every known non-premium publication —
is four regions:

1. **Masthead** — study 10 §02 / [0041](./README.md). The publication name is not a link.
2. **Header** — [0056](./README.md). Cover or wash, overlapping mark, name, description, facts.
3. **Archive** — [0059](./README.md). Reader cards, newest sealed first.
4. **Footer** — the wordmark ([0053](./0053-wordmark-is-type.md)) and a line that names the renderer.
   No colophon: this page is not a sealed document.

Compose the cache, don't unify it: the header from the publication head (immutable), the archive
from the current list (short-lived), the theme from the claim ([0055](./0055-claim-fails-open.md)).

## Alternatives

- **Treat it as a sealed page** under [0049](./0049-pull-revalidation.md)'s render key. Rejected:
  the list moves independently of the publication head.
- **Substack intro + body.** Rejected in study 11 §06: featured posts, email capture, subscriber
  counts.
- **Ghost Casper grid, no banner.** Closer, but wastes `coverImage` and breaks the locked-slot rule
  the moment a photograph sits beside a title.

## Consequences

- The renderer needs a listing query it does not have. See [`schema-gaps.md`](../schema-gaps.md).
- Open question #3 in [`open-questions.md`](../open-questions.md) is closed. The editing tools are
  not; they are a new open item.
- Principle 32.
