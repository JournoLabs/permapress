# 0343 — A version page names the same canonical page as its post

- **Status** — Accepted
- **Date** — 2026-12-26
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0334](./0334-a-publication-names-its-posts-home.md),
  [0253](./0253-a-history-row-is-a-publish.md)

## Context

0334 lets a publication name each post's original page as its home, and speaks only of the post
page's `rel=canonical`. A version page (0253) kept naming the PermaPress post page. A title that
said the original site is home therefore told search engines two different things.

## Decision

- **A version page's `rel=canonical` and `og:url` are the post page's**, for the same post under
  the same title. That covers `/v/{version}` and `/v/{version}/changes`.
- **The post and the title as they are now decide it**, not the version shown. An old version whose
  `importUrl` was different, or missing, still names today's address.
- When the title doesn't name the original page, or the post has no http(s) `importUrl`, a version
  page names the PermaPress post page, as before.

## Alternatives

- **The shown version's `importUrl`.** Refused: correcting a post's original address would leave its
  old versions pointing search engines at the wrong one.
- **Each version page canonical to itself.** Refused: search would index every old version beside
  the post.

## Consequences

- Both loaders in `apps/reader/src/lib/recordPages.ts` get the canonical from one function. The
  version page already holds the current post and title, so it reads nothing more.
- A cached version page follows a change of home within its `s-maxage` plus one stale serve, as
  0334 says of post pages.
