# 0033 — Every destructive action is named for what it actually does

- **Status** — Accepted; the “Unpublish never appears” clause is **superseded by [0085](./0085-publish-unpublish.md)**
- **Argued in** — study 08 §01, §02
- **Supersedes** — —

## Context

Study 08 opened by auditing what the shipped product's destructive controls do:

| label | what it actually does |
| --- | --- |
| Move to trash | Adds an entry to `appState.trash`. The item is filtered out of lists. Nothing is deleted — not the local record, not Arweave, not the attestation. |
| Delete permanently | Sets `_markedForDeletion: 1` on the local row. Arweave untouched. EAS untouched. **And because the app syncs from EAS when a wallet connects, an item deleted this way can come back on its own.** |
| Retract | Not built. EAS revocation exists and works in `@seedprotocol/publish`, wired to no UI. Attestations are already created `revocable: true`. |
| Unpublish | Cannot exist. An Arweave transaction cannot be withdrawn and anyone holding the tx id keeps the content forever. |

*"Delete permanently"* is the least accurate label in the product: it doesn't delete, it isn't
permanent, and it appears on a red button with no confirmation step.

## Decision

| label | when | why |
| --- | --- | --- |
| **Move to trash** | always, for the first step | Names a destination rather than an erasure. Already what the code does. |
| **Delete draft** | in the trash, for an item never published | The only copy in existence, and it really does end here. |
| **Remove from this device** | in the trash, for an item already published | Precisely what happens: the local copy goes, the record stands, and reconnecting the wallet may bring it back. |
| **Retract** | the unbuilt one | Publishing already has a word for *the record stands and is marked as withdrawn*, and that is exactly what EAS revocation does. |

Two of these are **state-derived, not fixed**: the same menu position says different words depending
on whether the item has ever been published, because the consequence genuinely differs.

**"Unpublish" never appears anywhere in the product, in any form, including error messages and empty
states.** It promises something the medium cannot do.

## Consequences

- *Delete draft* is the only action that warrants a confirmation dialog, and it is the only place
  `--danger` appears as a fill. See [0032](./0032-danger-b3261e.md), [0035](./README.md).
- **The state-derived labels need a `hasBeenPublished` signal at the menu.** Getting the wrong label
  here is worse than the current single wrong label, because it would be confidently wrong.
- Deleting an *attested identity* and deleting a *live publication* each need their own warning
  sentence rather than the shared one — the consequences are different and both are surprising. See
  [`open-questions.md`](../open-questions.md).
- **Retract is a product decision, not a design one, and it is the next real one.** The answer
  determines whether PermaPress is a press that can issue a correction.
