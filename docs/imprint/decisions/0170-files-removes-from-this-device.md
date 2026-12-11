# 0170 — Files removes from this device. Only the Seed database is deleted, in red. Its results are the app’s toasts

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review (the `@seedprotocol/react` hooks asked for in 0169)
- **Supersedes** — [0169](./0169-seed-components-are-painted-by-their-tokens.md)’s interim clauses:
  the `:has(.seed-fm-warning)` red fill, the toasts drawn to look like the app’s, and the two
  package defects patched in the host sheet
- **Extends** — [0033](./0033-deletion-vocabulary.md), [0159](./0159-a-toast-reports-what-you-just-did.md)

## Context

0169 painted `/files` and listed what CSS couldn’t fix: the verb was always *Delete*, the package
ran its own toaster, and two package defects needed host patches. The next `@seedprotocol/react`
release adds `deleteAction(files) → { label, destructive }` and
`onNotify(message, tone, notice)`, and fixes both defects.

Taking `deleteAction` means saying, per set of files, which verb is true. The hook runs once per
row on every render, so it can only look at paths — not at whether an item was ever published.

## Decision

**The verb is *Remove from this device*, in ink. A set that holds the Seed database
(`db/seed.db`) is *Delete*, in red.**

| Set | Label | Tone |
| --- | --- | --- |
| One file | *Remove from this device* | ink; the confirm is the ink fill |
| Several | *Remove 3 files from this device* | ink |
| The database alone | *Delete the Seed database* | `destructive`: red text, red confirm |
| Several, database among them | *Delete 3 files* | `destructive` |

- The database test is the package’s own (`/(^|\/)db\/seed\.db$/`), so the red verb and the
  dialog’s consequence note always come together (principle 10, 0034).
- The label never repeats a file name: the package appends it to a row’s accessible name.

**Results go to the app’s toaster** through `onNotify`, in 0159’s words, built from the notice:

| Notice | Toast |
| --- | --- |
| Removed | *Removed 3 files from this device.* |
| Database deleted | *Deleted the Seed database. Reload the app.* |
| Some failed | *Couldn’t remove a.sql. The other 2 files were removed.* — or *Nothing changed.* — stays until Dismiss |
| Several downloaded | *Saved files.zip.* |
| Download failed | *Couldn’t download 3 files. Nothing was saved.* |
| Path copied / failed | *Path copied.* / *Couldn’t copy the path. Select it in the panel instead.* |

## Alternatives

- **Red when a file has no copy on Arweave.** The right rule, and the one 0033 implies for an
  unpublished draft’s `html`. Refused for now: knowing it means mapping an OPFS path back to an item
  and its publish state, which the per-row, synchronous hook can’t afford. Every other file is a
  cache of the record or of something the SDK can rebuild, except draft bodies — see Consequences.
- **Keep *Delete* everywhere.** 0033: name what it does. The bytes leave this browser; the record
  and other devices are untouched, as the dialog already says.
- **Remove the confirm for non-destructive sets** (principle 20, undo beats confirm). Refused: OPFS
  removal can’t be walked back, so there is nothing for an Undo to restore.

## Consequences

- `FilesPage` owns `deleteAction` and `onNotify`. `filesManager.css` loses the button-colour and
  dialog-margin patches, the `:has()` red rule and the toast imitation.
- **The page needs the next `@seedprotocol/react` release.** On 0.6.10 the props don’t exist
  (type errors) and the two defects return without the host patches. Bump the dependency with this.
- Removing an unpublished draft’s body file is ink, not red. That understates the one case where
  the bytes exist nowhere else. If it bites, the fix is a cheap path → item index the hook can
  read, not a change to this rule.
- 0169’s mapping, overrides and the rule that Seed components are painted by their tokens stand.
