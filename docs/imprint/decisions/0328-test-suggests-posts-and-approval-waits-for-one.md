# 0328 — Test suggests up to five posts, and approval waits for a test since the map changed

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

A Re-publish maps each post when its turn comes, with the pipeline's map as it is then. A map that
works on the feed's newest items may not work on a ten-year-old post. Only a test maps a body.

## Decision

- **Suggestions** come from what Inspect saw: the oldest, the newest, the longest, one with no date,
  then one per name the authors list doesn't hold. Up to five, none tested since the map changed,
  none ticked for the author.
- **Test {n} posts** runs them one at a time. Results list under *Tested since the map changed* and
  *Tested before the map changed*.
- **A result opens 0123's guest** with Plan, Page, HTML and Source; Source is the raw item the map
  read. A failed one says its sentence with **Open in Setup**, which opens Setup's Shape step with
  that post as the sample.
- **Approval waits for one test since the map changed**: the server names `needs_test` and the
  verb's fact says *Test a post first: the map changed since the last test.*

## Alternatives

- **Test every post.** Refused: a dry run per post on a large site is hours of server time for
  little the five don't show.

## Consequences

- Extends 0118 and 0123.
- *Open* is offered only on results from this visit; the server keeps a test's outcome, not the
  item it read.
