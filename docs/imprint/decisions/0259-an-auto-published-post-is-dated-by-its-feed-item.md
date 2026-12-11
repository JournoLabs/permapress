# 0259 — An auto-published post is dated by its feed item

- **Status** — Accepted
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review (a Try again from Runs sorted an old post as new)
- **Supersedes** — —

## Context

[0108](./0108-date-published-is-author-dateline.md) dates a post by `datePublished` and falls back
to the seal time. On a feed post that field came only from a map edge, and package `autoMap` pairs
neither `pubDate` nor `isoDate` with it, so a map left as Auto-map made it has no edge. Those posts
printed and sorted by seal time. Items sealed as they arrive hide this, because the two times nearly
match. An item sealed late, by Try again, Publish all or a release from the queue, shows it.

## Decision

**Composing a post's property bag fills `datePublished` from the feed item when the map produced no
date: `isoDate`, then `pubDate`.** This runs on the server for every run, so maps already saved get
it without an edit or a save. rss-parser writes `isoDate` for RSS `pubDate`, `dc:date` and Atom
`published`, when the date parses. An item with neither field falls back to the seal time, as in 0108.

**A date the map produced stands.** An author who points the edge at another field keeps that field.

**Auto-map adds the edge** (`rss-isoDate`, else `rss-pubDate`), so a new map shows what the server
will do. Saved maps are not rewritten; the map shows no edge and the server still fills the date.

Posts already sealed keep their seal time until a new version carries `datePublished`. The Sealed
time in the record panel is unchanged.

## Alternatives

- **Auto-map edge only.** Rejected: every saved map would still seal the wrong date, and the fix
  would depend on an author re-running Auto-map.
- **Add the alias in `@seedprotocol/mapping`.** Rejected as the fix: it has the same gap for saved
  maps. Worth raising with the SDK, after which our edge becomes redundant.
- **Sort lists by the Run's date.** Rejected: the page, the byline and the record would disagree, and
  the host reads records, not Runs.
