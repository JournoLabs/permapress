# 0158 — Delete auto-publish is a delayed commit behind an Undo window, offered on or paused

- **Status** — Accepted; *Pause does not stop a run* **superseded for a queued post past the window by
  [0344](./0344-a-post-whose-worker-stops-is-settled-by-the-server.md)**
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review of the click-through
  `prototype/permapress-imprint-auto-publish-delete-app.html`
- **Supersedes** — —
- **Extends** — [0033](./0033-deletion-vocabulary.md), [0097](./0097-more-opens-a-menu.md),
  [0137](./0137-inclusion-verbs-and-runs.md), [0159](./0159-a-toast-reports-what-you-just-did.md)

## Context

An author could not get rid of an auto-publish once it was saved. The list rows had no menu, the
feed map page had no head action, and permapress-api has no delete for a pipeline. Local drafts
had a remover in code (`clearFeedMapDraft`) but no control.

A saved pipeline is a server row, not a Seed item. Its map document, When predicate, baseline and
Runs history exist nowhere else, so removing it is a real erasure. That pulled in three settled
rules at once: undo beats confirm (principle 20, 0035), red means no other copy exists
(principle 10, 0032), and a destructive act is named for what it does (0033).

## Decision

**Delete is a named verb in More, on the list row and on the feed map page. It waits out a
four-second Undo window before anything is sent. There is no confirm dialog. It is offered
whether the auto-publish is on or paused.**

| Row | Verb | Treatment |
| --- | --- | --- |
| Saved auto-publish | **Delete** | `--danger` text in the menu, `--danger-soft` hover. Never a filled red button: there is no dialog. |
| Local draft (never saved) | **Delete draft** | Same, per 0033. |

**Placement**

- **List.** `FeedPipelineListItem` and `FeedMapDraftListItem` gain the standard row More (⋮):
  *Edit*, a rule, then *Delete* / *Delete draft*. Same component and order as Post and
  Publication rows.
- **Feed map page.** A 32px More in the `PageHeader` action slot (0097). Today it holds one verb.
  It is not on the commit row: that row is Save / Run test / Turn on (Pause), and 0152 already
  moved Check now away from Pause because a mis-click there loses items.
- **New, empty map** (`/auto-publish/new` with nothing entered): no More. There is nothing to
  delete.

**The window** (anatomy in [0159](./0159-a-toast-reports-what-you-just-did.md))

- Choosing Delete leaves the row in place, struck through and dimmed, and its state column
  reads *Deleting…*. The toast reads *Deleting auto-publish for {publication}…* or
  *Deleting draft…*, with **Undo** and a draining rule. Undo restores the row and nothing was
  sent.
- From the feed map page, the page closes onto the list at once and the window runs there.
  Unsaved edits go with it.
- Closing the tab inside the window sends nothing, so nothing is deleted.
- Starting a second delete commits the first. There is one Undo at a time.
- When the window closes, the row folds away and the toast says what stopped and what stayed:
  *Deleted. It no longer checks the feed. Posts it already published stay published.* The middle
  sentence appears only if it was on. A draft says *Draft deleted.*

**What stays**

- **Posts it published stay published.** Deleting the tool is not Unpublish (0085). The toast
  says so every time, because it is the first thing an author worries about.
- **Publish automation stays connected.** The wallet grant is not per pipeline. When the last
  pipeline is deleted, the empty list says *Publish automation is still connected for this
  account. It can’t publish anything without a mapped feed.* and offers *Disconnect
  automation*, because the feed map page was the only place that verb lived.
- Mapping the same feed again is safe: Turn on reads which items are already there (0149), so
  nothing old republishes. No copy is needed for this.

**A post mid-publish**

- The server refuses the delete with 409 while any run is `detected`, `mapped` or
  `awaiting_signer`.
- The feed map page knows its runs, so Delete is drawn disabled with *A post is publishing. You
  can delete this once it finishes.* (linked by `aria-describedby`).
- The list does not load runs, so the request goes out when the window closes and the row comes
  back: *Couldn’t delete {publication}: a post is publishing. Try again when it finishes.
  Nothing changed.*
- Any other failure returns the row as it was: *Couldn’t delete {publication}: {reason}. Nothing
  changed.* There is no retry button; the author can just do it again.

## Alternatives

- **Confirm dialog with a filled red button.** Refused. 0035 keeps the dialog for what cannot be
  walked back, and a delayed commit can be. 0137 refused a dialog for an on-chain revoke, which is
  a larger act than deleting a server row.
- **Only paused auto-publishes can be deleted** (*Pause it first*). Refused in review. Pause does
  not stop a run already mapping or publishing (`poll_pipeline` checks `enabled`; `map_run` and
  `publish_run` do not), so the 409 case remains either way. Pause lives only on the feed map
  page, so gating from the list means open, Pause, back, Delete. The Undo window already guards
  against the mis-click that gating would guard against.
- **Move to trash.** Refused. Trash holds Seed items and offers Restore. A deleted pipeline row
  cannot be restored, and drawing it in Trash would offer an action the product cannot perform
  (principle 15).
- **Archive / soft delete with Restore.** Not now. It adds a state, a list filter and a server
  retention policy for a config that takes minutes to rebuild. Revisit if authors ask.
- **Delete at the foot of the feed map page (a “danger zone”).** Refused. It would be a second
  home for the verbs More already holds, next to the commit row.
- **Bare *Delete* text on every row.** Refused for the same reason as 0137’s Remove.

## Consequences

- **permapress-api:** `DELETE /api/auto-publish/pipelines/:id`, scoped by wallet and chain like
  GET. 204 on success; 409 with a sentence while a run is in flight. Runs go with it
  (`FeedItemRun.pipeline` is already `on_delete=CASCADE`). The poll schedule needs no change; it
  only reads existing enabled rows.
- **App:** `deleteFeedPipeline` in `autoPublishApi.ts`. After a successful delete, also
  `clearFeedMapDraft` for any local draft whose `pipelineId` matches. Otherwise `visibleDrafts`
  in `AutoPublishPage` stops hiding that draft and it reappears as a Draft row.
- The Undo toast is hosted above the routes so it survives the form → list navigation (0159).
- The empty Auto-publish list reads the automation grant to decide whether to show the
  still-connected fact.
- Runs history is lost with the pipeline. The posts keep their own records; nothing outside
  Runs pointed at the run rows.
