# 0304 — An open tab takes over a closed tab's publish, and the card follows the lock

- **Status** — Accepted (built against Seed 0.8.4, 2026-12-08)
- **Date** — 2026-11-24
- **Argued in** — no study; decided in review, against Seed main after 0.8.3 (the SDK's ADR 0038)
- **Supersedes** — [0295](./0295-a-publish-no-tab-runs-waits-for-the-next-load.md)
- **Extends** — [0262](./0262-no-run-needs-its-dialog.md)

## Context

0295 was written against Seed 0.8.2, where a publish whose tab closed sat `in_progress` with
`publishLockHolder` answering `'none'` until some tab loaded. The card showed it as not live, said
what the next load would do with its step, and offered **Reload**. To word the Uploading case it
copied Seed's restore rule (`isRestorableSnapshot`), which 0295's own Alternatives had refused.

Seed's next release after 0.8.3 changes that
("Change request: export whether this tab holds a seed's publish lock", SDK ADR 0038). Every open
tab queues for the lock of each publish another tab runs. When the running tab closes, the browser
grants the lock to the first tab in the queue, which resumes the publish from its saved row the way
a load would, marking one it can't resume `interrupted`. Takeover is automatic and can't be turned
off. `onPublishLockHolderChange(listener)` calls back with a seed whose holder may have changed.

So `'none'` on an `in_progress` row now lasts a moment in the common case: while the lock moves
from the closing tab to the next. It lasts longer only when no open tab queued for it, for example
a tab that missed the `publish-lock-taken` message. A tab that has just released a lock also reads
`'none'` until the lock manager frees it, as before.

A publish taken over that reaches attestation signs with the taking tab's wallet, so a wallet that
confirms each transaction asks in that tab, which may be in the background. A publish restored at
Attesting waits for Retry, as at a load, so nothing is sent until the author
clicks it in that tab.

## Decision

**The card shows which tab runs a publish, read when the lock changes. A brief `'none'` changes
nothing on the row; a `'none'` that stays is a publish no tab picked up, and Reload picks it up.**

### Reading the holder

- A seed whose publish this tab's `PublishManager` has is `'here'` without asking the lock, as in
  0295. A publish this tab takes over is therefore `'here'` as soon as it resumes.
- For the other `in_progress` rows, the card reads `publishLockHolder` when the rows change and
  when `onPublishLockHolderChange` names the seed. The 5-second poll and the `visibilitychange`
  read are dropped.

### A brief `'none'`

When a seed's holder becomes `'none'`, its row keeps the holder it last showed for 5 seconds. If a
read inside that time gives `'here'` or `'other-tab'`, the row takes it. The 5 seconds is one timer
per seed that reads `'none'`, not a poll; when it ends, the card reads the holder once more. A row
first seen as `'none'` has no last holder and shows as this tab's for those 5 seconds, as an
unknown holder did before 0295.

### A `'none'` that stays

After those 5 seconds the row is 0295's `stopped` row, with one sentence for every step:

> *Its tab closed and no open tab picked it up. Reload to pick it up.*

The foot offers **Reload**, on the same terms as 0295: only while no run in this tab needs the tab.
A reload restores the publish; one that can't resume comes back `interrupted`, and the card's
existing words for that (*Stopped when the tab closed. Publish again to finish it.*) take over.
The card no longer reads Seed's restore rule.

### Waiting for the run's wallet

Seed 0.8.4 takes over or restores a publish only in a tab whose registered wallet publishes as the
row's `context.address` (its publisher, sender, signer or owned addresses), and checks again when the
wallet changes. A reload doesn't help a row no tab's wallet matches. So a `stopped` row reads this
tab's wallet first:

- No wallet registered: *Waiting for your sign-in. It carries on here once you connect.*
- A wallet that doesn't publish as the row's address:
  *Started from 0xAbCd…1234. It carries on here once you switch to that account.*

Neither offers **Reload**. The wallet's addresses are read with the holders and again whenever the
app registers a wallet with Seed, since Seed 0.8.4 exports neither its `publishesAs` rule nor a
change event for it.

### Holds

Unchanged from 0262 and 0295. A `'here'` publish sets the leave warning and holds Sign out; an
`'other-tab'` publish holds Sign out and the record's controls, with no leave warning. A `stopped`
row holds only its record, with *Trash is back when this publish carries on or stops.*

### Takeover itself

PermaPress takes Seed's takeover as it ships and asks for no option to turn it off. A publish should
not wait for a reload when an open tab can run it, and 0295's **Reload** existed only because none
could.

## Alternatives

- **Keep 0295's row for every `'none'`.** Refused: in the common case it would show *Its tab
  closed* for the moment it takes the lock to move, and flicker on every handover.
- **Show a brief `'none'` as *in another tab*.** Refused: nothing runs it yet, and principle 3 says
  the card shows only what it can observe. Keeping the last holder for 5 seconds shows something
  that was true a moment ago, and the row settles to an observed holder or to `stopped`.
- **Keep the 5-second poll alongside the event.** Refused: the event covers every change Seed
  makes to the lock, and SDK ADR 0038 refused polling for the same reason.
- **Keep the step-by-step words for a `'none'` that stays.** Refused: they need Seed's restore rule,
  which is Seed's to read, and a reload settles the same question exactly by restoring or
  interrupting the publish.
- **Ask Seed to let us turn takeover off.** Refused: the cost is a wallet prompt that may appear in
  a background tab, which is smaller than a publish that waits for a reload.

## Consequences

- `usePublishLockHolders.ts` subscribes to `onPublishLockHolderChange` instead of polling, and
  keeps the last holder for 5 seconds when a read gives `'none'`. `HOLDER_POLL_MS` goes.
- `publishCardRun` loses `uploadCantResume` and `NO_TAB_LINE.uploading`; `NO_TAB_LINE` becomes the
  one sentence above.
- The handoff's ask to export `isRestorableSnapshot` is withdrawn.
- Built against Seed 0.8.4, which carries ADR 0038. The holders are read again after every
  `setPublishWallet` the app makes, which stands in for the wallet change event Seed keeps internal.
- Whether a takeover checks that the taking tab's wallet is the one the publish started with is
  asked of Seed. If it doesn't, an account switch in an external wallet (which calls `stopAll` and
  hands this tab's publishes on) could let another tab attest under a different address. This
  record doesn't depend on the answer, but the card would need words for a publish no tab may take.
