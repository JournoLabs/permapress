# 0152 — Check now polls the feed immediately, at most once every two minutes

- **Status** — Accepted
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (local end-to-end walk,
  "Design: Auto-publish end to end, locally")
- **Supersedes** — —
- **Extends** — [0151](./0151-on-says-when-it-checks.md)

## Context

0151 tells the author the feed is checked every ten minutes. An author who has just posted
and wants to see it go out still waits up to ten minutes. Locally, `just feeds-poll` covers
that for developers; authors had nothing.

## Decision

**While on, Runs has a quiet *Check now* button. It polls this pipeline's feed at once, the
same `poll_pipeline` as the schedule. The server allows it once per cooldown, two minutes by
default (`FEED_CHECK_NOW_COOLDOWN_SECONDS`).**

- `POST /api/feeds/pipelines/:id/check`. 409 *Turn on to check the feed.* while paused. 429
  with `nextCheckAt` and `Retry-After` inside the cooldown.
- The cooldown runs from `last_polled_at`, so a scheduled poll counts: there is no point
  checking again seconds after the schedule did.
- Two clicks can't both poll: the request claims the slot with a conditional update on
  `last_polled_at` before fetching.
- While cooling down the button is disabled and says *You can check again at {time}.*,
  linked with `aria-describedby`. The time is the last poll plus the server's cooldown
  (`checkCooldownSeconds` on the pipeline), both observed or configured (principle 3).
- After a check, the status line adds *Check now found {n} new item(s).* or *Check now found
  no new items.*
- Placed in Runs, not in the commit row beside Pause. A mis-click on Pause loses items (0149).
- Check now never re-checks items already in the baseline or already run. It is the
  scheduled poll, early.

## Alternatives

- **No limit.** Refused: each check fetches someone else's feed, and an impatient author
  would hit it repeatedly.
- **A limit kept only in the browser.** Refused: the server is what protects the feed host.
- **Count only manual checks toward the cooldown.** Refused: a check right after a scheduled
  poll finds nothing new.

## Consequences

- `pipeline_to_dict` reports `checkCooldownSeconds`.
- A slow feed makes the button slow (the poll runs in the request, 30 s fetch timeout). Map
  and publish still go through Celery.
