# 0295 — A publish no tab runs waits for the next load, and the card says so

- **Status** — Superseded by [0304](./0304-an-open-tab-takes-over-a-closed-tabs-publish.md)
- **Date** — 2026-11-10
- **Argued in** — no study; decided in review, against `@seedprotocol/publish` 0.8.2
- **Supersedes** — —
- **Extends** — [0262](./0262-no-run-needs-its-dialog.md)

## Context

0262's Running card treats every Seed publish in progress as this tab's, because Seed couldn't say
which tab runs one ("Change request: export whether this tab holds a seed's publish lock"). Seed
0.8.2 exports `publishLockHolder(seedLocalId)`, which resolves `'here'`, `'other-tab'` or `'none'`.
`'here'` and `'other-tab'` fit what the card already does for app runs. `'none'` is new.

`'none'` on an `in_progress` row means the tab running the publish closed and no open tab runs it.
Every tab sees the row, so today each would show the publish as live, step and seconds counting,
with *Keep this tab open until this finishes.* under it, and set the leave warning for it. None of
that is true: nothing is running, and closing this tab changes nothing.

What happens to such a publish (Seed 0.8.2, `restoreFromDb.ts` and `restorableSnapshot.ts`):

| saved step | at the next load of any PermaPress tab |
| --- | --- |
| Preparing | restored, and carries on |
| Uploading | marked `interrupted`, because the signed data items aren't saved. The card already reads that as *Stopped when the tab closed. Publish again to finish it.* Seed restores an upload with nothing left to upload, but the app can't see that from the step |
| Attesting | restored waiting for Retry, which reconciles with the chain before it can send. The card already reads that as *Couldn't attest. Open it to try again.* |

No open tab takes the publish over. A reload of this tab, or any newly opened tab, is a load.

`'none'` is also what a tab sees for a lock it has just released, until the lock manager frees it,
and the answer changes when the running tab closes without the row changing.

## Decision

**A publish that no tab runs isn't live. Its row says the tab closed and what the next load does,
and it holds nothing.**

### The row

- **Phase:** not live. It counts toward neither *Running* nor the leave warning. With no live row on
  the card, the label is *Didn't finish*. The row has no `--fail` dot: nothing failed.
- **Words,** from the saved step:
  - Preparing or Attesting: *Its tab closed. It carries on when PermaPress next loads.*
  - Uploading: *Its tab closed while uploading, so it can't carry on. Publish again after a reload.*
- **No seconds.** The step isn't moving.
- The name opens the run in Runs, as for any row.

### The foot

When the card has a `'none'` row, the foot offers **Reload** with the row's sentence, but only while
no run in this tab needs the tab: a reload would stop those. While one does, the foot keeps that
run's sentence, and the `'none'` row's own words say what the next load does. **Reload** is
`location.reload()`. It is the only control the card adds; Stop stays off the card (0262).

### Holds

A `'none'` publish holds nothing that 0262's holds table lists for the tab: no leave warning, and Sign
out is open. Signing out stops only publishes this tab runs.

Its record's own controls (Move to trash, Publish, Unpublish, Remove unpublished changes) stay held,
because the next load restores the publish onto that record. The sentence is *Trash is back when this
publish carries on or stops.*, not *… when this finishes.*, since nothing will finish until a load.

### Reading the holder

- A seed whose publish this tab's `PublishManager` has (`PublishManager.getPublish`) is `'here'`
  without asking the lock. That covers the moment after this tab releases a lock, before the row
  says `completed`.
- For the other `in_progress` rows, the card asks `publishLockHolder` when the rows change, every
  5 seconds while any `in_progress` row exists, and on `visibilitychange` to visible. It stops
  polling when no row is in progress.
- `'other-tab'` takes the card's existing *· in another tab* row and foot, and sets no leave warning,
  as 0262 already does for app runs.

## Alternatives

- **Keep showing it as live.** Refused: it tells the author to keep a tab open that isn't running
  anything, and warns on closing it.
- **Hide it until the next load.** Refused: the author started it on this device, and 0262's card is
  where they look for it. A publish that vanished would read as lost.
- **Call it failed.** Refused: nothing failed, and two of the three steps come back on their own.
- **Have this tab take the publish over.** Not available: Seed restores only at load, and running
  restore again in an open tab isn't exported.
- **Reload on the author's behalf.** Refused: a reload stops this tab's own runs and throws away
  unsaved work in an open dialog.
- **Copy Seed's restorable rule into the app** to split *Uploading* exactly. Refused for now: the
  rule depends on `bundlerUploadNotNeeded` in the saved context, which is Seed's to read. The step
  is enough for the words; an upload with nothing to upload says it can't carry on and then does.

## Consequences

- `publishCardRun` takes the holder and gains the not-live row; `cardModel` leaves it out of the
  live count and the foot's strictest need, and adds **Reload**. `workingRuns` in
  `helpers/runHolds.ts` sets `needsTab` only for `'here'`, and drops `'none'` runs from Sign out
  while keeping them on their record.
- `HOLD_SENTENCE` gains the record sentence above.
- The code waits for the Seed 0.8.2 bump (`chore/seed-0.8.2`) to reach `staging`.
- Seed could export `isRestorableSnapshot`, or say on the row whether a load can resume it, so the
  Uploading words are exact. That's a small ask for
  "Change request: export whether this tab holds a seed's publish lock", not a blocker.
- Polling `navigator.locks.query()` every 5 s while a publish is in progress is a lock-table read per
  tab, with no network.

## Notes

2026-11-10: built. `hooks/usePublishLockHolders.ts` reads the holders, hosted by `useRunHoldsHost`
in `App`; `publishCardRun` takes the holder and gives the `stopped` row; `cardModel` gains `reload`;
`workingRuns` takes the holders. Tests are in `test:running-card` and `test:run-holds`.

Two departures from the record above:

- **The Uploading words follow Seed's restore rule, not the step.** The step counts
  `creatingArweaveDataItemsPhase2` and `rewritingHtmlEmbedded` as Uploading, and Seed restores
  both, so the step would have said *can't carry on* for publishes that do. The card reads the
  saved state and `bundlerUploadNotNeeded`, as `isRestorableSnapshot` does. That copies Seed's
  rule, which the Alternatives refused; it goes once Seed exports the rule.
- **The foot doesn't repeat the row's sentence.** Each `stopped` row already says what the next
  load does, so the foot shows only **Reload**, under any sentence a live run in another tab
  gives it.

A `stopped` row isn't put away when it's opened, since it hasn't ended; **Dismiss** still puts it
away for this page load. The TopBar chip's dot is `--fail` only when a row failed.

Not checked in the browser: the dev server couldn't start from this worktree. A real check needs
two tabs, a publish, and the running tab closed mid-step.

