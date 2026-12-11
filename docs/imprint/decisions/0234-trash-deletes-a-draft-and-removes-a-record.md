# 0234 — Trash deletes a draft after a confirm and removes a published item behind Undo

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — code audit (G16-08); Keith's answer 7 ("implement 0033")
- **Supersedes** — —
- **Extends** — [0033](./0033-deletion-vocabulary.md), [0032](./0032-danger-b3261e.md),
  [0158](./0158-delete-auto-publish-is-a-delayed-commit.md)

## Context

Every Trash row had a solid red *Delete permanently* that deleted the local item on click. 0033
names that label the least accurate in the product and replaces it with two state-derived verbs.
0032 allows a red fill only on the confirming button of an act nothing can undo. Neither record
says how *Remove from this device* is guarded, and the audit asked for a confirm before any
delete, published items included.

Principle 20 answers that: a confirm is for the one act that cannot be walked back, and everything
else gets Undo. For a published item the record stands on the network, so removing the local copy
is not that act. 0158 already put a deletion behind a delayed commit.

## Decision

The row's verb comes from Seed's publish state (`getSeedPublishState`, via
`usePublishPendingDiff`). An unpublished (revoked) item counts as published: its record stands.
Until the state has been read the row offers Restore only.

| item | verb | guard | colour |
| --- | --- | --- | --- |
| never published | **Delete draft** | A confirm: *Delete this draft?* · *{name} was never published, so this device holds its only copy. Deleting it can’t be undone.* | `--danger` text on the row's outline pill; the confirm's **Delete draft** is the solid `--danger` fill |
| published | **Remove from this device** | No confirm. A four-second Undo window (0158): the row dims, strikes through and reads *Removing…*; the toast reads *Removing {name} from this device…* with **Undo** | Ink outline pill. No red anywhere |

When it lands, a draft says *Draft deleted.* and a removal says *Removed from this device. The
published record stands.* A failure keeps the entry in Trash and says *Couldn’t delete it. It is
still in Trash.*

The copy does not promise the item stays gone or that it comes back. `schema-gaps.md` records
when a removed item can return; nothing here depends on it.

## Alternatives

- **A confirm for both.** Rejected: principle 20, and a dialog for an act the record survives
  teaches authors that every dialog is routine.
- **Red for both.** Rejected: principle 10. A published item has a copy elsewhere.
- **Keep one label until the signal is certain.** Not needed: the publish state is read per row,
  and the row offers no verb until it is.

## Consequences

- `TrashPage` reads the publish state per row; `TrashPage.test.ts` covers both verbs, the confirm,
  Undo and the loading rule.
- `schema-gaps.md`'s *Trash always says Delete permanently* line is settled.
- A published item with local edits that were never published loses those edits when it is
  removed. The toast does not say so; if that matters, it is the next record.
