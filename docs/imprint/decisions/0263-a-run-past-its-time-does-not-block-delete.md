# 0263 — A run past its time doesn't block Delete, and a publish's time starts when the worker claims it

- **Status** — Accepted; the *Not now* on sweeping stuck runs **superseded by
  [0344](./0344-a-post-whose-worker-stops-is-settled-by-the-server.md)**
- **Date** — 2026-10-31
- **Argued in** — no study — found building [0158](./0158-delete-auto-publish-is-a-delayed-commit.md)
- **Supersedes** — —
- **Extends** — [0158](./0158-delete-auto-publish-is-a-delayed-commit.md),
  [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md),
  [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)

## Context

0158 refuses Delete while any run is `detected`, `mapped` or `awaiting_signer`. Read literally, a
run left in one of those states by a dead worker blocks Delete forever, and that pipeline can never
be removed. 0158 also predates 0248, which added `publishing`, the one state in which a post is
actually going out.

The delete plan's fix was a window from `created_at`. That doesn't hold under 0248: the publish
queue runs one at a time, so a run can wait far longer than a publish takes, and a run that
queued an hour ago may have started a second ago.

## Decision

**A run is in flight while it is `detected`, `mapped`, `awaiting_signer` or `publishing`, and the
latest of its `created_at`, `queued_at` and `publishing_at` is within `FEED_PUBLISH_TIMEOUT_SECONDS`
plus 120 seconds.** Past that no task can still be working on it: the publish task's hard limit is
the timeout plus 60 seconds, and mapping comes first.

- `publishing_at` is new. The worker stamps it in the same update that claims the run.
- Deleting a pipeline with a queued run past the window is safe: `publish_run` claims with a
  conditional update, finds no row and does nothing. The same goes for a run older than the window
  that is waiting for `map_run`.
- The feed map page mirrors the rule to draw Delete disabled, at the server's default timeout. The
  server decides.

**Delete takes the owner's billing session and nothing else.** A support token is refused, as 0219
lists. Premium isn't required: a lapsed subscriber can still remove what they made, from the feed
map page, which stays readable without Premium (0222). The Auto-publish list redirects them to
Settings, so that page is their one way to Delete.

## Alternatives

- **The window from `created_at`.** Refused. It stops refusing the publish most likely to be
  running, the one that waited in a long queue.
- **Stamp the claim into `queued_at`.** Refused. `queued_at` is a run's place in line (0248), and
  one column would carry two meanings.
- **Sweep stuck runs to `failed` and keep 0158's rule as written.** Not now. Nothing else needs a
  sweep, and it would have to reason about the same timeout.

## Consequences

- `auto_publish` migration `0012` adds `FeedItemRun.publishing_at`. Run responses carry
  `publishingAt`. Runs that are publishing as it deploys have none, and use their other times.
- `poll_pipeline` records its result with `update`, and `map_run` returns quietly on a missing run,
  so a delete between a fetch and its writes raises nothing in Celery.
- The delete plan numbered this record 0160, which was taken by the time it was built.
