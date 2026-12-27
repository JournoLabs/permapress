# 0248 — A held item publishes only when the author asks, and Auto-publish publishes one item at a time

- **Status** — Accepted; *owner only, like Retry* **superseded by
  [0250](./0250-try-again-is-turn-ons-trust.md)**; *a publish that dies mid-way still leaves its run
  Publishing…* **superseded by [0344](./0344-a-post-whose-worker-stops-is-settled-by-the-server.md)**
- **Date** — 2026-10-28
- **Argued in** — no study — decided in review, after a release on staging
- **Supersedes** — [0184](./0184-a-name-nobody-assigned-holds-its-item.md)'s **Release** clause
  (assigning a name re-runs every item held for it, behind a 4-second Undo) and
  [0185](./0185-assigning-a-name-is-not-a-map-edit.md)'s consequence that the authors endpoint
  *then releases held runs for the assigned string*; also the release clauses of
  [0244](./0244-an-authors-entry-names-a-list-of-identities.md) (*Release. Unchanged from 0184*)
  and [0245](./0245-split-then-lookup.md) (*Assigning it releases the item under every part*):
  an Assign there answers the name, and the author is asked as below
- **Extends** — [0153](./0153-runs-show-state.md) (run states and Try again)

## Context

Under 0184, assigning a name released every run held for it. Leaving Hold in the 0184 sentence did
the same for every author-held run. Each released run went to the Celery worker and on to the
feed-publish sidecar at once. A feed that had held twelve to twenty items for one name published
them all in parallel: they filled the worker's slots (each holds one for up to five minutes), so
polls and mapping waited, and the sidecar ran every publish at once through one managed account
and session key. Nothing limited this, and nothing had tested it. A poll that finds many new items
starts the same burst without any release.

The author also didn't choose it. Assigning a name is a statement about who wrote something; it
read as one, and published a backlog.

## Decision

**Nothing publishes because a condition changed. A held item publishes only when the author asks,
and Auto-publish publishes one item at a time.**

**Assigning releases nothing.** Writing an authors entry (0185) writes the entry. Changing the 0184
sentence away from Hold saves the sentence. Held runs stay **Held** in both cases. A held run whose
name now has an entry, or that the sentence would now publish, offers **Try again** in place of
**Assign**, with the detail *{name} is assigned now.*

**The author is asked.** When an assignment answers held items and the feed is on, the page opens
a dialog:

- Title: *Publish the held items by {name}?* (one item: *Publish the held item by {name}?*)
- Body: *{n} items in Runs are held for {name}. They publish one at a time.*
- Verbs (the first is the `--press` primary; **Not now** is the dialog's Cancel):
  - From a run's **Assign**, with other items held for the name: **Publish this one**,
    **Publish all {n}**, **Not now**.
  - From a run's **Assign**, alone: **Publish it**, **Not now**.
  - From the authors list: **Publish all {n}** (**Publish it** for one), **Not now**.
- **Not now** closes the dialog. The runs stay Held, each with Try again.
- While paused there is no dialog; the rows say *Turn on to try again.* (0153).

The dialog is the confirmation, so a release has no 4-second Undo. When a new identity is published
first (0184, 0242), its confirm's closing write is the entry alone, its done note reads *Items held
for {name} wait in Runs.*, and **Done** opens this dialog.

**One at a time.** Every Auto-publish publish (a release, a Try again, a new item from a poll)
waits its turn on one server-wide queue that runs a single publish at a time, in the order the
runs joined it.

- A run waiting its turn reads **Queued** · *{i} of {n} in this feed*, with **Cancel**. Its place
  counts only this feed's queued runs; other feeds' runs may sit between them.
- **Cancel** takes a run that hasn't started out of the queue. It returns to **Held** with the
  detail *Taken out of the queue.* and Try again.
- The run being published reads **Publishing…**, as before. It can't be cancelled.

## Alternatives

- **Keep the bulk release behind the 4-second Undo.** Refused. Four seconds is not a decision about
  twenty posts, and the burst is the problem whether or not the author meant it.
- **Release in parallel with a cap.** Not now. Parallel UserOps from one managed account have not
  been shown safe at the bundler, and one at a time is enough for today's volume.
- **One queue per wallet.** Later, if one feed's backlog starts delaying others noticeably. It needs
  a lock per managed account instead of one worker.
- **Have the app call Try again for each run.** Refused. The page would have to stay open, and the
  server still wouldn't limit concurrency.

## Consequences

- API: `PUT …/authors` and the pipeline `PUT` never release. `POST …/pipelines/:id/release` with
  `{ heldAuthor }` tries again every held run for that name that the pipeline can now publish
  (owner only, like Retry). `POST …/runs/:runId/cancel` moves a queued run back to Held.
- API: `publish_feed_item` runs on its own Celery queue, `feed_publish`, served by a worker with
  concurrency 1 and prefetch 1. `awaiting_signer` now means queued; a new `publishing` status marks
  the run in progress, claimed with a conditional update so Cancel and the worker can't both win.
  Runs carry `queuedAt`.
- Deploy: a `celerypublishworker` service in every Compose file, started by deploy like the others.
- App: `runRowState` gains *Queued* with Cancel, *Publishing…* for `publishing`, and Try again for a
  held name that is now answered. The release dialog replaces the delayed-commit toast.
- Cost: a twenty-item release takes twenty publishes end to end, and another feed's new item waits
  behind them. A publish that dies mid-way still leaves its run **Publishing…** until someone looks,
  as `awaiting_signer` did before.
