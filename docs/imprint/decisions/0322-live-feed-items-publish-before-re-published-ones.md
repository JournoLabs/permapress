# 0322 — Live feed items publish before re-published ones

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Auto-publish publishes one item at a time from one queue (0248). A Re-publish can approve hundreds
of posts (0320). If they entered that queue together, every author's new feed items would wait
behind one author's back catalogue, for hours.

## Decision

A Re-publish feeds the publish queue one post at a time, and only when no feed item is waiting.

- Every 30 seconds the queue starts the next approved post, only when no feed item waits in the
  publish queue or is publishing and no Re-publish post is on its way.
- Re-publishes take turns: the one that started a post least recently goes first, and within one,
  the oldest batch first, oldest post first.
- A post starts as a run on the author's pipeline, read from its page, then publishes like a feed
  item: the map, held items, Try again and the preserved copy all apply.
- The single publish worker and its rules (0248) are unchanged.

## Alternatives

- **A second publish worker for Re-publish.** Refused: parallel publishes share one managed account,
  which 0248 rules out.
- **A priority on the one queue.** Refused: the queue can't reorder what is already in it, and runs
  created at approval would still sit there in bulk.

## Consequences

- A Re-publish slows down while feeds are busy, and never the other way round.
- The author sees whether a feed item is ahead of their Re-publish.
- A wallet without Premium or an active key is skipped and its Re-publish paused with the reason;
  nothing resumes on its own.
