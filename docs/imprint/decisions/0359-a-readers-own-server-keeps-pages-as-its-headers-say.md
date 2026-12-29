# 0359 — A Reader's own server keeps pages as its headers say, and browsers keep none

- **Status** — Accepted
- **Date** — 2026-12-29
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0357](./0357-a-reader-shows-the-network-or-the-titles-its-owner-lists.md) (a Reader on
  its owner's domain, and the paths it owns)

## Context

Every page the Reader sends says how long a shared cache may keep it: `s-maxage`, and for most pages a
`stale-while-revalidate` time in which an old copy may be served while a new one is fetched. Some
pages have no stale time on purpose. A post whose body no gateway served yet, and the 404 for a post
published seconds ago ([0290](./0290-view-page-waits-for-the-host.md)), must not outlast their few
seconds.

On `permapress.xyz` the hosting provider's cache follows those headers, and takes both times out
before a browser sees them. Someone who runs the Reader on their own server has no such cache. The
usual nginx settings for one serve an old copy of any page while it is refreshed, whatever its header
says, and pass both times on to browsers, some of which would keep pages by them.

## Decision

**The Reader's own server has nginx in front of it, which keeps pages exactly as their
`Cache-Control` says. Browsers check every page.**

- **Only the header decides.** nginx has no times of its own and no rule for serving old copies. An
  answer with `no-store`, or with no `Cache-Control`, isn't kept, and neither is a page cut off
  halfway.
- **A page is kept under its whole address,** query included. Nothing else in a request changes which
  page is served. When several requests arrive at once for a page not kept yet, one reaches the Reader.
- **A browser is told `public, max-age=0, must-revalidate`** in place of the shared cache's times. The
  Reader's `max-age` is passed on where it sends one, so `/media` stays an hour in a browser.
  `no-store` is passed on as it is, and so is the header of built assets, which browsers keep for good.
- **The cache is in memory, up to 100 MB.** A restart or any change to the site's settings empties it,
  so a record added to `SITE_HIDDEN` is a 404 at once, not after a day of old copies.
- **A redirect is kept for 15 seconds,** as an identity's already is
  ([0348](./0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)). On `permapress.xyz` the other
  redirects have no `Cache-Control`. nginx wouldn't keep one like that, and would go on serving the page
  it had at a renamed address for a day, so the build for an owner's own server adds the header.
- **`/health`** says which version of the Reader is running, and is never cached. Only the build for
  an owner's own server has it. On `permapress.xyz` it is a 404, though 0357 reserves the path there too.

## Alternatives

- **`proxy_cache_use_stale updating`,** which most nginx examples have. Refused: it serves old copies of
  the pages whose header forbids it.
- **Keeping old pages up through any error.** Refused for the same reason. A page whose header has a
  stale time already outlasts errors.
- **Times set in nginx.** Refused: they would have to follow every change to the Reader's headers.
- **No page cache.** Refused: each visit would render the page again, and a large title's page can take
  more than a minute the first time.
- **A cache on disk.** Refused: it would outlive a change of settings and serve a hidden record.

## Consequences

- When the Reader answers errors or is stopped, a page whose header allows it stays up as it was, for as
  long as a day. Other pages show the error.
- An edit or an Unpublish reaches a page after up to its `s-maxage` and one more visit, as on
  `permapress.xyz`. On a page nobody has opened for hours, that visit gets a copy hours old.
- Requests for one address whose answer can't be kept, such as an error, reach the Reader one at a time.
  If it fails slowly, visitors to that page wait in line.
- After a restart the first visit to each page waits for its render.
- A new kind of page needs only the right header from the Reader. One sent without a header is rendered on
  every visit.
