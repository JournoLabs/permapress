# 0262 — No run needs its dialog: a card in the nav shows every run, and each says what it needs

- **Status** — Proposed
- **Date** — 2026-10-30
- **Argued in** — no study; click-through
  `prototype/permapress-imprint-support-requests-app.html`
- **Supersedes** — [0242](./0242-a-confirm-the-page-waits-on-shows-its-run.md)'s *if a hidden run
  fails, the dialog opens again on the failure*
- **Extends** — [0077](./0077-publish-starts-a-run.md),
  [0159](./0159-a-toast-reports-what-you-just-did.md),
  [0191](./0191-first-run-is-a-start-modal.md),
  [0242](./0242-a-confirm-the-page-waits-on-shows-its-run.md),
  [0261](./0261-a-support-request-is-one-press-by-the-owner.md)

## Context

Authors leave modals and publish popovers open until a run ends, because nothing says whether they
may close them, and nothing shows the run once they do. The chip sits in the slot Publish left, so it
leaves with the page. The one sentence on the subject is in the feed map confirm, and it names that
chip.

What each run actually depends on (`@seedprotocol/publish` 0.8.0, `packages/app` on `staging`):

| event | a publish run | the feed map's closing write |
| --- | --- | --- |
| closing a dialog or popover | carries on | carries on |
| changing page | carries on: `PublishManager` sits above the routes | carries on, but its result and any failure have nowhere to land: the run is state in `useFeedMapPersist` and `useFeedAuthors`, in the page |
| closing or reloading the tab | stops on `beforeunload`. On the next load Seed restores it from its saved row and carries on, unless it was uploading: signed data items aren't saved, so that run is marked interrupted and Runs reads *Canceled* | lost |
| signing out | stops: `handleDisconnect` calls `PublishManager.stopAll()` | lost |

So no dialog holds a run up. The tab does, and the app doesn't say so: it sets no `beforeunload`
warning, signing out gives no warning, and **Move to trash** isn't guarded in `SeedListRow` or in
More. An Auto-publish run is on the server, so nothing in the browser touches it.

## Decision

**No run depends on a dialog, a popover or a page. Runs are owned above the routes, and the nav shows
them all.**

### Each kind of run says what it needs

Every kind of run declares one of these in one place, `helpers/runKinds.ts`, with a test that fails
on a kind that has no entry. The words come from that entry, so screens can't disagree.

| needs | words | runs |
| --- | --- | --- |
| `tab` | *You can close this. It carries on, and the sidebar shows where it is. Keep this tab open until it finishes.* | Publish, feed map records and closing write, support requests, Inclusion, Bring-in once moved |
| `server` | *You can close this, or leave PermaPress. It carries on without you.* | Auto-publish runs, Try again on one |
| `page` | *Stay on this page until it finishes.* | none once the feed map's run moves above the routes; **no new run may use it** |

The sentence sits in the dialog's foot and the inspector while the run is live, with **Hide** as the
way to close (0242). A dialog that blocks a run forever isn't an option: a run that needs an answer
stops and waits in the card.

The inspector no longer opens by itself when a run starts. The chip and the card are enough, and an
open popover is what asks to be babysat. It keeps *You can keep editing. Those changes go in your
next Publish.* (0077).

### The Running card

It sits above Getting started and any support request, at the foot of the workspace nav, in the
anatomy of 0191's block: `--wash`, radius zero, no `--press`. It is drawn only when there's something
to show, and reads from `usePublishProcessesState` and the app-level run store.

- **Label:** *Running*; once nothing is live, *Finished*, or *Didn't finish* if a row failed. No
  count: nothing here waits on the author (principle 76).
- **Each row:** the record's name, then its step and seconds, *Uploading · 12s* (0242). No bar and no
  percentage. The name opens the run: its dialog if it has one, otherwise the run in Runs.
- **More than three:** the three newest, then **All runs**.
- **Under the rows:** the one sentence for the strictest live `needs`, shortened to *Keep this tab
  open until this finishes.* for `tab`.
- **Success:** *Published*, with the seal when it's a real attestation (principle 08) and **View
  page ↗** when there is a page. It stays until **Dismiss** or ten seconds after the author next
  does something, then leaves as 0168 says.
- **Failure:** a sentence starting *Couldn't*, the `--fail` dot, and it stays until opened or
  dismissed (0159). It doesn't open a dialog over whatever the author moved on to. This replaces
  0242's reopening.
- **Stop isn't on the card.** It stays in the inspector, away from a row people click to look.
- **Below `lg`,** where the nav is a sheet, the TopBar shows a chip with the step, and it opens the
  sheet.
- The card reports `aria-live="polite"`, and only when a step or a result changes, never each second.

Only work the author started on this device appears. Auto-publish's own runs stay in Runs: they
start without the author, and the card would never be empty.

### What's held while a run is live

Internal rule: **a control that could stop or change a live run is held, and says why.** The helper
`useRunHold(seedLocalId)` returns the reason, and every control below reads it. Imprint's rule for a
control that can't be used applies (0192, 0220): it's replaced by a fact, or drawn disabled with
the reason beside it, never disabled in silence.

| control | while a run is live |
| --- | --- |
| Close or reload the tab | the browser's own leave warning, set only while a `tab` run is live. The browser's words can't be changed, so the card carries the reason |
| Sign out | the account pill stops opening the menu and says *You can sign out when this finishes.* It sits in thirdweb's details modal, so it can't be disabled from outside |
| Move to trash, list row and More, for that record | *Trash is back when this finishes.* |
| Remove unpublished changes, Unpublish, Publish, for that record | held the same way; Publish already gives way to the chip |
| Turn on, Disconnect automation | held during a support request or a Turn on |
| Editing the record | **stays open** (0077). The snapshot has left; edits are the next record |
| Other records, other pages | stay open |
| Stop | stays, as the one deliberate way to end a run |

The sentence in the Settings help and the first-publish note (0194) say the same: the tab has to stay
open, signing out stops a run, and editing doesn't.

## Alternatives

- **Add a *leave this open* line to the dialogs and stop there.** Refused: it tells authors to wait
  on something that isn't holding the run up, and the anxiety stays.
- **Lock the app with a blocking modal during a run.** Refused: 0077, and a publish can take minutes.
- **Run on the server so the tab can close.** Not available: the owner's account signs in the
  browser. Seed's restore covers part of this, and only for publish; the words stay at *Keep this
  tab open* because a run caught uploading doesn't come back. A restored run finishing with a
  reconnected wallet hasn't been tested.
- **A toast for progress.** Refused by 0159.
- **Put the card in the TopBar.** Refused: a line is too short for several runs, and the sidebar
  already holds what's waiting on the author.
- **Show every Auto-publish run.** Refused: above.

## Consequences

- `useFeedMapPersist`, `useFeedAuthors` and the 0261 runner move their run state to a store hosted in
  `App`. That's the largest piece here. Until it ships, the feed map confirm says *Stay on this page
  and keep this tab open until it finishes.*
- A second tab sees the same `in_progress` rows, so *Keep this tab open* can name the wrong tab. The
  card needs to know which tab owns a run.
- Sleep and lost connections can't be held. Whether a run survives them hasn't been tested; if it
  doesn't, the failure sentence has to say what to do.
- Bring-in has its own run (0080) and isn't traced here beyond being listed.

## Notes

2026-11-02: the Running card is built (`components/Running/RunningCard.tsx`, `hooks/useRunningCard.ts`,
the model in `helpers/runningCard.ts` with `test:running-card`). It shows Seed's publishes by record
name, the feed map's closing write, and Add work as one row; Runs gains a section for the last two.
Below `lg` the TopBar chip opens the nav sheet. Checked in the browser at 1024 and 375 px with a
waiting run and a run that couldn't tell whether a record published, using rows written to the runs
store by hand, not a real publish.

Not built yet: **View page ↗** on a finished row. A finished publish row says *Published* with the
seal and opens the run. Seed doesn't save when a publish step began, so a row's seconds count from
when this tab first saw that step.

2026-11-02: the holds are built. `helpers/runHolds.ts` decides them, with `test:run-holds`;
`useRunHoldsHost` in `App` reads the runs once and sets the leave warning, and `useRunHold`,
`useSignOutHold` and `useAutomationHold` read the result. A run holds only while it works: a Seed
publish in progress and not waiting for Retry, or an app run that is pending or running. A run
waiting on the author or an account holds nothing, or it could hold Sign out for as long as nobody
answers.

- **Move to trash,** in the head's More and on list rows, is drawn disabled with *Trash is back when
  this finishes.* under it, for any record a working run names.
- **The account pill** keeps thirdweb's button mounted, since it owns auto-connect, and stops the
  click before it; a popover says *You can sign out when this finishes.*
- **Turn on** is replaced by *Turn on is back when the feed that's turning on finishes.* while
  another feed's Turn on works, and **Disconnect automation**, on the feed map and Auto-publish, by
  *Disconnect automation is back when Turn on finishes.* This record named neither sentence.
- **The leave warning** is set while a run that needs the tab works. A run another tab holds keeps its
  holds here but sets no warning. Seed's publishes can't say which tab runs them, so every tab warns
  for all of them.

Unpublish and Remove unpublished changes have no control in the app yet, so there was nothing to
hold. Support requests (0261) don't run in the app yet either, so only a Turn on holds the
automation controls. Trash was checked in the browser with a draft post and a Turn on row written to
the runs store by hand, and the leave warning by setting the working runs from a temporary hook. Sign
out and the automation controls need a signed-in account and weren't checked there.

2026-11-04: the run sentences come from `helpers/runKinds.ts` everywhere. The feed map's closing
write says `tab`'s; a name's new identity, still published from the page, says `page`'s. The publish
inspector says `tab`'s while the run is live, its Close is now **Hide**, and it no longer opens when
a run starts; the chip opens it. `test:run-kinds` fails on any screen that writes *Keep this tab
open* or *Stay on this page* itself; the card's shortened sentence is the one exception. None of this
was checked in the browser, since the inspector needs a real publish and the confirm a signed-in
account.

2026-11-04: the card names the tab that holds an app run. A feed map or Add work run another tab
holds reads *… · in another tab*, and when every live run is elsewhere the foot says *Running in
another tab. Keep that tab open until this finishes.* With a run here as well, the foot is this
tab's. Neither sentence was in this record. Seed's publishes can't say which tab runs them yet, so
they still count as this tab's, in the card and the leave warning;
"Change request: export whether this tab holds a seed's publish lock" asks Seed to export it.
Checked in the browser with a second tab holding the run's lock.
