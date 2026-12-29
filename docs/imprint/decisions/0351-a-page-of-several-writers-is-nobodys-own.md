# 0351 — A page above several writers' posts is nobody's own

- **Status** — Accepted
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0345](./0345-a-feed-publishes-only-while-its-site-links-back.md),
  [0346](./0346-what-counts-when-a-feeds-link-is-checked.md)

## Context

0345 counts a link on the author's own page, which it takes to be the page the feed's address sits
under: `/author/ana/` for `/author/ana/feed`. The same reading makes `/blog/` the own page of
`/blog/feed/`. A blog's index can show each post's text, so one contributor's link there would pass
the check for everyone's posts. 0345 refuses the same link in a recent post.

## Decision

**When a feed names two authors or more, the page it sits under counts only if one name is on every
item.** A feed that names one author or none keeps 0345's rule.

- `/author/ana/` counts while Ana is credited on every item, with or without a co-author.
- `/blog/` stops counting once two people write there separately. The link has to be on the home
  page or an about page.
- An item that credits nobody has no name to share, so in a feed that names several people the page
  doesn't count.
- Names match as 0346 has them: spaces and case don't matter, and *Ana and Bob* in one string is
  one name.
- A page that passed before and no longer counts isn't read again for the link.

## Alternatives

- **Never count the page when the feed names several authors.** Refused: one guest co-author would
  take away Ana's own page.
- **Count only addresses that look like an author's, such as `/author/` or `/by/`.** Refused: it is
  a guess about each site's address scheme.

## Consequences

- A feed that passed on its blog's index is held once a second writer joins, unless the site links
  from its home page or an about page.
- Ana's own page stops counting while one of her items credits *Ana and Bob* as a single name.
