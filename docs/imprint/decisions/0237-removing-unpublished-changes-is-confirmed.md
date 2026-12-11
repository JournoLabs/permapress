# 0237 — Removing a published item that has unpublished changes asks first and names them

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — Keith's refinement on accepting 0234
- **Supersedes** — —
- **Extends** — [0234](./0234-trash-deletes-a-draft-and-removes-a-record.md),
  [0033](./0033-deletion-vocabulary.md)

## Context

0234 removes a published item from this device with no confirm and a four-second Undo, because its
record stands on the network. Its last consequence names the gap: edits made since the last Publish
were never attested, exist only on this device, and are deleted with the item. The toast didn't say
so.

That is the case 0033 gives *Delete draft* a confirm for: this device holds the only copy of what is
lost. Principle 20 reserves a confirm for the act that can't be walked back, and deleting
unpublished changes is that act, even though the record survives it.

## Decision

The row reads the change count from the same `usePublishPendingDiff` read that picks its verb:
`pendingValueChangeCount`, the number the posts list prints as *Publish N changes*.

| item | guard on **Remove from this device** |
| --- | --- |
| published, no unpublished changes | 0234 unchanged: no confirm, a four-second Undo |
| published, unpublished changes | A confirm: *Remove {name} from this device?* · *{name} has {N} changes that were never published. This device holds the only copy, and removing {name} deletes them. The published record stands.* (singular: *a change … was … it*). Buttons **Cancel** and **Remove from this device** |
| never published | 0234 unchanged: *Delete draft* behind its confirm |

**No red.** The row verb stays 0234's ink outline pill. The confirming button is the app's primary
verb button (`--press` fill, as in the new-version confirm), not the solid `--danger` fill. Red
means no copy of the item exists anywhere (0032), and this item's record does exist; the confirm
carries the loss in words, which 0032 asks of every destructive control anyway.

**A confirmed removal commits at once.** It deletes the local item when the button is pressed and
then says *Removed from this device. The published record stands.* There is no Undo window after the
confirm. 0234's confirmed *Delete draft* commits at once, and 0158 uses an Undo window in place of a
dialog, never on top of one. A confirm followed by a second chance to cancel would be two guards on
one act. A failure keeps the entry in Trash and says *Couldn't delete it. It is still in Trash.*, as
0234 does.

## Alternatives

- **Keep the Undo path and add a toast line.** Rejected: an Undo toast is a four-second window
  that's easy to miss, and what it would warn about can't be recovered once the window closes.
- **Confirm, then the Undo window.** Rejected: two guards for one act, and no record puts a delayed
  commit behind a dialog.
- **The solid `--danger` fill on the confirm.** Rejected: the record survives, so this is not the
  one red surface (0032, principle 10). *Delete draft* keeps it alone.
- **Confirm every published removal.** Rejected by 0234 and principle 20: with no unpublished
  changes, nothing is lost that the record doesn't hold.

## Consequences

- `TrashPage`'s row takes `pendingValueChangeCount` from `usePublishPendingDiff`. One dialog serves
  both confirms; `TrashPage.test.ts` covers the changes confirm, the no-changes Undo path and the
  draft confirm.
- The count is the item's own value changes against its last Publish. Unpublished edits on related
  records (the publish graph's `editedPublishedChangeCount`) are not counted.
- 0234's last consequence is settled.
