# 0149 — Auto-publish only publishes items that arrive while it is on

- **Status** — Accepted
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (local end-to-end harness design,
  "Design: Auto-publish end to end, locally")
- **Supersedes** — —
- **Extends** — [0118](./0118-save-test-turn-on.md), [0122](./0122-feed-map-publishes-the-title.md)

## Context

0122 and the Turn on confirm say *Turn on does not backfill existing feed items*. The server
didn't do that. `poll_pipeline` created a run for every item that passed When and had no run
yet, and nothing recorded what was in the feed at Turn on. So the first poll after Turn on
sealed the whole feed, and every seal is permanent.

Fixing it forced a question 0118 left open: an item published to the feed **while the
automation is paused**. Turn it back on, and is that item new?

## Decision

**Auto-publish publishes an item only if it first appears in the feed while Auto-publish is
on. An item that arrives while it is off is missed, not late.**

- At every off → on, the server reads the feed and stores every current `item_key` on the
  pipeline (`baseline_item_keys`), **regardless of When**. Poll never runs those items.
- The same happens when the feed URL changes while on.
- If the feed can't be read at Turn on, Turn on is refused and the pipeline stays off:
  *Couldn't read the feed: {reason}. Turning on needs to see which items are already there,
  so it stayed off.* Turning on without a baseline would seal the whole feed.
- Update while on (same feed URL) keeps the stored baseline.
- Baseline items write no run. Runs lists what Auto-publish did, not what it ignored.
- Turning on never takes a retroactive publishing action. To publish a missed item, the
  author publishes it by hand.

## Alternatives

- **Baseline only at the first Turn on; seal what arrived during a pause.** Refused. Turning
  something on would then publish posts the author may have forgotten about, at once and
  permanently. Off has to mean off.
- **Compare `pubDate` with `connected_at`.** Refused. Feeds omit, backdate and mis-zone
  `pubDate`; `item_key` is what the pipeline already trusts.
- **Write a `skipped` run per baseline item.** Refused. A feed of fifty items would fill Runs
  with fifty rows of nothing on the first day.
- **Baseline only items that pass When.** Refused. An old item When skipped would seal the
  moment When is loosened.

## Consequences

- Turn on now fetches the feed in the request. A slow feed makes Turn on slow (30s fetch
  timeout).
- Items missed while paused are not surfaced anywhere. If that proves useful, it can be
  derived later: baseline keys with no run that are newer than the last pause. That needs
  its own record and must only show observable facts (principle 3).
- Pipelines turned on before this record have an empty baseline. They have already polled,
  so their existing items already have runs; nothing changes for them.
- *Hold the first matching post* (Phase 4 of
  "Spec: Auto-publish — test it before it runs") holds the first item that
  arrives after Turn on, not one from the baseline.
