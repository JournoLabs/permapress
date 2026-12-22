# 0331 — A found post with the title of one of the author's Posts is marked, as a fact

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

The server drops posts it can match by address to a post already published. It can't see posts
brought in by hand from elsewhere, so a Re-publish could publish one twice.

## Decision

A public post whose title matches one of the author's published Posts keeps its box and says *Same
title as a post you published {date}.* The app checks, against the author's own Posts. Nothing is
unticked for the author.

## Alternatives

- **Untick it.** Refused: two posts can share a title (a series, a weekly column).

## Consequences

- Extends principle 13: the fact is what the app observed, and the author decides.
