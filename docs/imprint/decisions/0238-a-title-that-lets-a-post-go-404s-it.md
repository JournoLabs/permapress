# 0238 — A title that no longer holds a post 404s it, for now

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — code audit (P3-10), decided by Keith
- **Supersedes** — in [0135](./0135-a-post-may-be-in-many-titles.md)'s *Routes*, the row
  "`/{pub}/{post}` · `pub` had an Inclusion, now revoked · **301** → home"

## Context

0135 sends a title that once held a post, and no longer does, to the post's home with a 301, and
404s a title that never held it. The resolver can't tell those two apart without reading the
post's earlier versions or the title's revoked Inclusions, so it has kept 0101's outcomes: a title
the post's `publication` doesn't name is a 404.

## Decision

**`/{pub}/{post}` for a title that doesn't hold the post now is a 404, whether or not it held it
before.** That covers a title that dropped the post and an author who pulled the post out of the
title. A post whose `publication` is empty still 301s to `/posts/…`, as today.

A 301 to the home is the better answer for an old link. It waits until we know what readers and
authors expect from a title that let a piece go.

## Alternatives

- **Read the title's revoked Inclusions** (one EAS query on a miss) and 301 when one names the
  post. Deferred, not refused: it is the first thing to try when this record is revisited.
- **Read the post's changelog through query.** Exact, but more reads on every miss.

## Consequences

- `resolvePostUnderPublication` in `apps/site/src/lib/resolve.ts` keeps its outcomes; its comment
  cites this record instead of saying the rows wait.
- The other rows of 0135's *Routes* table stand.
