# 0326 — Posts found names every source tried and every reason a post is left out

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

A site's posts are found by several routes (its platform's API, a sitemap, a feed page, a crawl). An
author who expected 300 posts and sees 240 needs to see why, and the counts must be ones the server
observed (principles 14, 15).

## Decision

- **While it reads**, the step lists each stage as the server reports it, and the summary says
  *Reading {k} of {n}*.
- **Where PermaPress looked** lists every source the discovery log names, with what each found.
- **Left out** groups excluded posts by reason, in a fixed order, each with its sentence and the
  posts under **Show**. A group with no posts isn't drawn.
- **Looked cut short.** A post the inspector couldn't tell was public has a checkbox and a
  **Look** link that opens its page on the site. Ticking it picks it by hand.
- **Expected more?** takes a listing page or pasted addresses, and says which it refused.
- **Failed.** A discovery that failed says the server's sentence with **Try again**.

## Alternatives

- **One total.** Refused: a bare number the author can't reconcile reads as lost posts.

## Consequences

- Rows show only after Inspect, the stage that reads each post's title and date.
- Paths are shown as the site has them, in mono.
