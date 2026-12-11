# 0048 — Public pages are prerendered from the feed and invalidated by a publish hook

- **Status** — **Superseded by [0049](./0049-pull-revalidation.md)**
- **Argued in** — study 10 §11, first draft
- **Supersedes** — —

## Context

The public post page needed a delivery mechanism. The obvious reasoning: Ghost renders on every
request because its content is mutable rows in MySQL; PermaPress's content is immutable and
content-addressed; therefore PermaPress's pages are static and this is the easiest static site anyone
has ever had to build.

## Decision

Enumerate posts with `getStaticPaths()` over the Seed RSS feeds at build time, prerender them, and
purge the cache from a hook in `usePublishHandler` when a post is sealed.

## Why it was wrong

The premise is half true, and the wrong half to build on.

1. **A sealed version can't change, but the URL pointing at it can.** A post has a permanent identity —
   its root attestation uid — and a *moving head*. New versions get sealed, attestations get revoked,
   publications get renamed. `permapress.xyz/{pub}/{post}` is a mutable pointer at immutable content,
   which is the shape of a Docker tag over a digest, not the shape of a static file. Treating the two
   as one problem is how you serve a stale record for a month.
2. **A publish hook cannot be the correctness mechanism, because the network is open.** A version can
   be sealed from the desktop build, from another Seed client, or straight against the schema by
   anyone holding it. None of those fire our hook. Neither does a revocation performed elsewhere.
3. **There is no authoritative list of posts to enumerate.** The RSS feeds are a convenience index
   maintained by a service, not a registry. `getStaticPaths()` over a feed builds whatever the feed
   happened to contain at build time and silently omits the rest — including everything published in
   the following five minutes.

## Kept because

"The content is immutable, therefore the site is static" is a genuinely persuasive sentence and it
will be said again. The counter is that immutability applies to the *version*, never to the *name*.
