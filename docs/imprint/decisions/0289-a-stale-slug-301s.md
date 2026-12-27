# 0289 — A slug that no longer matches 301s to the current one when the trunc finds the seed

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review (open question 29)
- **Supersedes** — [0083](./0083-slug-and-uid-trunc.md) step 4's *“mismatch may 301 … or 404”*

## Context

0083 let the host either redirect or 404 when a path's slug no longer matched the seed's. A slug can
change after a Publish, and View page ([0182](./0182-view-page-goes-to-the-live-page.md)) gives
authors addresses to copy and share. An address copied before a rename has to keep working, or every
rename breaks every link the author has shared. The Reader already redirects; this record makes it
the rule, so a later change can't turn it into a 404.

## Decision

**When the trunc identifies one seed, a path whose slug isn't that seed's current slug answers 301
to `{currentSlug}-{trunc}`, under the seed's canonical prefix.** This covers posts, publications,
identities and portfolios.

- When more than one seed shares the trunc, the slug picks among them. When no slug matches, the
  answer is 404: any redirect would be a guess.
- A revoked seed is a 404 ([0081](./0081-revoked-is-host-404.md)), whatever the slug says.
- A version page (`/v/{version}`) redirects the same way and keeps its version.
- A post path whose title segment and post segment are both stale takes two hops: the title's 301
  keeps the post segment, and the post route then redirects that.

## Alternatives

- **404 on mismatch.** Refused: a rename would break every shared link, and the trunc already says
  which record was meant.
- **Keep a history of old slugs.** Unnecessary while the trunc resolves. Revisit if truncs collide in
  practice.

## Consequences

- `canonicalOr` in `apps/reader/src/lib/resolve.ts` is the rule. `resolveSlugTrunc`,
  `resolveIdentitySegment`, `resolvePostUnderPublication` and `resolveHostPost` all end in it, so
  publication, identity, portfolio and post routes are now required to keep it.
- Closes open question 29.
