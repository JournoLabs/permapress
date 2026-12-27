# 0330 — Re-publish progress shows done of total and the time of the last publish

- **Status** — Accepted; the consequence for a run whose worker died **superseded by
  [0344](./0344-a-post-whose-worker-stops-is-settled-by-the-server.md)**
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

A Re-publish runs for hours on the server. The author comes back to see where it is; anything the
server doesn't observe would be a guess (principle 14).

## Decision

- **The status line**: *Publishing · {k} of {n} published · last published {time}*, with *New posts
  from your feeds publish first, so this slows while they do.* while a feed item is ahead. No time
  left and no pace.
- **Four counts**: Published, Waiting its turn, Waiting for you, Didn't publish. A post the feed
  published first counts as published and shows *Already published*.
- **Needs you**: the Re-publish's held and failed runs, oldest first, with *Nothing here publishes
  until you say so.* A held name offers **Decide who this is**; others **Try again**; while paused,
  *Resume to try again.*
- **All posts** with Post, Outcome, Byline and Processed. Only *Published* carries the seal.
- **Finished** names how many published, how many by Auto-publish and how many didn't, with **View
  publication**.

## Alternatives

- **A progress bar.** Refused: it implies a rate the server doesn't measure.

## Consequences

- Extends principle 14 and 0299.
- The app re-reads the Re-publish every 15 s while it publishes, and not while the document is
  hidden.
- A run whose worker died stops counting as on its way after the server's window: one in `detected`
  or `mapped` is marked failed with *PermaPress stopped while publishing this post. Nothing was
  attested, so trying again starts clean.*, so the Re-publish can finish and the run waits in Needs
  you. A run in `awaiting_signer` or `publishing` is left for 0263's check, because it may have
  sealed.
