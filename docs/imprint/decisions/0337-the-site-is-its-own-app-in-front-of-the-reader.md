# 0337 — The site is its own app in front of the Reader, on the same domain

- **Status** — Accepted
- **Date** — 2026-12-22
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0311](./0311-marketing-has-its-own-design.md)

## Context

`apps/reader` held two things. The record pages (posts, publications, identities, portfolios, the
directories, `/@{handle}`, `/media` and share images) render Seed content, and are the example a
developer would fork to build a reader of their own. The site is the homepage and the other pages
about PermaPress. 0311 already gave the homepage its own design; it still shared the Reader's
build, so changing a sentence on it took a public review, a staging deploy and a promote, and a
developer reading the Reader had to work around code that has nothing to do with records.

## Decision

**The site is a separate app in front of the Reader, on the same domain.** `permapress.xyz` and
`staging.permapress.xyz` answer with the site's own pages and pass every other path to the Reader,
which runs on its own host. The URLs of record pages don't change.

**The front doesn't cache what it passes on.** The Reader's CDN cache is the only one, so a record
page's `s-maxage` plus one stale serve is still the longest it can be out of date.

**The Reader owns these paths**, and no site page may use them:

- `/@{handle}`
- anything under `/posts`, `/publications`, `/identities`, `/portfolios`, `/network`, `/read`,
  `/media`, `/og` and `/_reader` (the Reader's built assets)
- any path whose first segment ends in `-` and eight hex characters: a publication and its posts

A path neither app has is the Reader's 404.

**The Reader has no site pages.** Its own `/` renders the network page, as `/read` does, so it has a
home page when it runs alone. On `permapress.xyz` the site answers `/`.

0311 stands: Imprint doesn't bind the site's pages, and still binds every page that shows
someone's records.

## Alternatives

- **The Reader in front, passing the site's paths on.** Record pages would skip a proxy hop, but
  the list of site pages would sit in the Reader's configuration, so adding one would again wait for
  a public change and a promote.
- **Path routing across projects at the hosting provider.** It avoids the hop, but its routing file
  has to live with the app that takes any root path. That is the Reader, for publication URLs, so it
  has the same fault.
- **Private extensions ([0316](./0316-production-may-run-private-extensions-and-says-so.md)).** They deploy with
  the Reader, which is the coupling this removes.
- **Caching in the front too.** Two caches in series could serve a record page for twice its
  `s-maxage` plus two stale serves.

## Consequences

- Every record-page request takes one proxy hop, and the site being down takes the record pages down
  at `permapress.xyz`.
- A new top-level route in the Reader needs a path the site doesn't use, and has to be added to the
  list above in a new record.
- The Reader must not build a URL from the request's host, which is its own and not the visitor's.
  Canonical and share URLs come from `site` in its Astro config, and redirects send paths.
- The header and footer in `@permapress/reader-ui` still link to the site's pages. In a Reader
  running alone the company links are 404s and **Apply for the beta** opens the network page; a fork
  replaces them.
- The Reader keeps its own copy of the brand files at the root (`favicon.ico`, `og.png`, `llms.txt`,
  `site.webmanifest`, the marks and icons), so it has them when it runs alone.
- 0311's file names (`MarketingLayout.astro`, `marketing.css`) no longer exist in this repository.
