# 0151 — While on, the page says how often it checks the feed and when it last did

- **Status** — Accepted
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (local end-to-end walk,
  "Design: Auto-publish end to end, locally")
- **Supersedes** — the *Pipeline on · {date}.* status line and the *Waiting for the next
  item. Existing feed items are not sealed.* empty Runs copy
  ([0118](./0118-save-test-turn-on.md), [0122](./0122-feed-map-publishes-the-title.md))
- **Extends** — [0149](./0149-off-means-missed.md)

## Context

An author added an item to their feed, looked at Runs, and saw nothing. Nothing was wrong:
the server checks the feed on a schedule, every ten minutes. But the page never said so, so
"not checked yet" read as "lost", and a quick Pause in that window silently dropped the item
(0149). Polling once more at Pause was considered and refused: an author may pause precisely
because an item they don't want published is on its way.

## Decision

**While on, the status line says how often the feed is checked, when it last was, and that
a new item appears in Runs after the next check.**

- *Pipeline on · {on since}. Checks the feed every {n} minutes; last checked at {time}. A new
  item appears in Runs after the next check.*
- `{n}` is read from the server's beat schedule (`pollIntervalMinutes` on the pipeline), not
  written into the app. With no schedule the clause is left out; with no poll yet it says
  *not checked yet*. No estimate of how long publishing takes: the page can't observe it,
  and each run's status in Runs already shows progress (principle 3).
- Runs re-reads every 15 s while on and the tab is visible, so the line and new runs update
  without a reload.
- Empty Runs while on: *Waiting for a new item. Items already in the feed when you turned
  this on are not published.*
- After Pause: *Pipeline paused. Items that appear in the feed while paused will not be
  published. Automation grant is still active.*
- *Sealed* leaves this copy for *published* (principle 4).

## Alternatives

- **Poll once at Pause, so items that arrived while on still publish.** Refused (above).
- **A countdown to the next check.** Refused: it's a prediction, not an observation, and beat
  timing drifts.
- **Hard-code “every 10 minutes”.** Refused: the schedule lives on the server and has already
  been missing once in local development.

## Consequences

- `pipeline_to_dict` reads the beat `PeriodicTask` on every pipeline response.
- Phase 4 of "Spec: Auto-publish — test it before it runs" (record 0148) adds
  *Newest item seen* to this line, and 0142 may rename *Pipeline on* to *On since*.
