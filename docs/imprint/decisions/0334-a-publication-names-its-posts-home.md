# 0334 — A publication names its posts' home: the original page or the PermaPress page

- **Status** — Accepted; *anything else keeps the PermaPress page* **superseded by
  [0361](./0361-a-title-names-its-own-site-as-the-original.md)** for a title with an address of its own
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — 0256, its *`rel=canonical` is unchanged* clause

## Context

The home is each post's canonical today (0135), so a post re-published from an author's own site
competes with that site in search (open question 42). Some authors want the site to keep its
standing; others are moving to PermaPress for good.

## Decision

- **`canonicalHome` on Publication** (schema v9, optional text). `source` makes each post's
  original page, its `importUrl`, the post page's `rel=canonical` and `og:url`. Anything else,
  absent included, keeps the PermaPress page. A post with no http(s) `importUrl` keeps its page.
- **The manage page** has the switch. It takes effect at the title's next Publish, like *Earlier
  versions*.
- **A Re-publish** shows it as *Home for these posts* in Which posts, preselected to *{site} stays
  home*. When the choice differs from the title's, the confirm publishes the title first, as its
  first step (0329).
- **Re-published runs carry `importUrl`.** When the map leaves it empty, a Re-publish run sets it to
  the post's address on the site, so the home and 0256's *Original* row have something to point at.

## Alternatives

- **Per post.** Refused for now: one rule per title is what a reader of the site can predict.
- **Always the source.** Refused: it takes standing from authors moving their writing for good.

## Consequences

- Supersedes 0256's *`rel=canonical` is unchanged*; extends 0135 and 0258.
- Answers open question 42, which is removed.
- A cached post page follows within its `s-maxage` plus one stale serve.
