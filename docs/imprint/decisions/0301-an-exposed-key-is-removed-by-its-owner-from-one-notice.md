# 0301 — An exposed Auto-publish key is a record the owner closes from one notice, and only the chain closes it

- **Status** — Accepted
- **Date** — 2026-11-22
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md) (only the owner
  removes PermaPress's key), [0225](./0225-the-support-notice-names-disconnect-automation.md),
  [0291](./0291-a-feature-can-ship-dark-per-environment.md) (the flag)

## Context

An Auto-publish grant is a session key PermaPress holds and the owner's managed account approves on
chain for the Seed executor only. The key can publish as the owner until it expires (90 days from
enrolment). It can't move funds. Only the owner's wallet can take it off the account; the server
can stop using it but can't remove it.

When the server's keys may be exposed, `mark_grants_compromised` marks every grant whose key no
longer decrypts `revoked` and turns off that wallet's pipelines. That hides the owner's only removal
control: **Disconnect automation** is offered only for an `active` grant. An owner is left with a
key still approved on chain and no way to remove it. Setting the grant back to `active` by hand lets
the owner press Disconnect, but also shows Auto-publish as running when the server can no longer
use the key.

Marking the grant itself isn't enough. When the owner sets up Auto-publish again, `prepare_grant`
writes the new key's address and authorization uid over the old ones on the same row, so a flag on
the grant would end up pointing at the new key and the old key's address would be lost. The
incident command's docstring already says to keep its output for that reason.

## Decision

**A key the owner must remove is its own record, separate from the grant. Support or the incident
command opens it. The owner sees one notice across the authoring app with one button that removes
the key from their account. The record closes only when the server reads the chain and the key is no
longer an active signer.**

### The record

`SessionKeyRemoval` in `permapress-api`, one row per key:

| field | |
| --- | --- |
| `wallet_address`, `chain_id` | the owner and chain, as on the grant |
| `managed_address`, `session_key_address` | what to remove |
| `authorization_uid` | blank when the key was installed but never authorized |
| `expires_at` | the key's end, null when the grant had none; the record closes itself after it |
| `reason` | internal; never sent to the app |
| `opened_by` | `incident` or the staff user |
| `opened_at`, `closed_at` | |
| `closed_how` | `removed` (the chain shows it gone after the owner's button) · `gone` (the chain shows it gone with no button press) · `expired` |

Unique on `(chain_id, managed_address, session_key_address)`. Opening one for a key already open is a
no-op.

### Who opens one

- `mark_grants_compromised` opens a record for every grant whose key doesn't decrypt and that has a
  session key address, whatever its status, including `pending_enroll` (the key may be installed
  without an authorization). A key that was never installed closes `gone` on its first read.
- A Django admin action on publish automation grants, **Ask the owner to remove this key**, opens a
  record from the grant's current key, marks the grant `revoked` and turns off the wallet's pipelines,
  as the incident command does. It works on any grant with a session key, a healthy one included,
  after a confirmation page that says the owner's Auto-publish stops.

The grant then follows its own lifecycle. The owner can set up Auto-publish again at once; the new
key gets its own grant and doesn't touch the record.

A revoked key is never brought back. The API's `confirm` refuses a revoked grant, and any key with a
record on its chain, open or closed, with 409. The app reads the grant again right before it
installs a prepared key and stops when the grant is revoked or now holds another key, so a tab that
was mid-enrollment doesn't put the exposed key back on the account. A revoke that lands between
that read and the install still installs the key; the server refuses to confirm it. If that key's
record was already closed, the refused confirm queues a chain read 15 seconds later, and a key that
is an active signer again reopens the record, so the owner sees the notice again. The reopened
record keeps who opened it and why, takes the grant's expiry and has no authorization uid, since the
one it held may already be revoked. The owner's removal takes the key off the account, then revokes
the authorization the tab attested, which the app finds on the indexer (see the notice below).

### The server reads the chain

A deployment serves one chain. Records for another chain are never returned or read. Two reads over
`CHAIN_RPC_URL`, as `handles/chain.py` does: `eth_getCode` on the managed account, then
`isActiveSigner(sessionKey)` on it. No code means no key. This is the check Seed's
`isAutomationSessionActive` makes.

- `GET /api/auto-publish/keys-to-remove` returns `{ "keys": [...] }`, the owner's open records for
  this chain, empty when there are none. Each one is
  checked first; a key the chain shows gone is closed `gone` and left out, and a key past
  `expires_at` is closed `expired` without a read. When the chain can't be read, the record is
  returned with `checked: false`.
- `POST /api/auto-publish/keys-to-remove/<id>/check` reads the chain for one record. Gone: the record
  closes `removed` and the answer is `{ "closed": true }`. Still active: `{ "closed": false }`.
  Unreadable: 503.

Both take the owner's billing token only. A support token gets 401: support can't remove an owner's
key and doesn't see the notice.

### The notice

A band at the top of every authoring page, above the page's own content, with a hairline under it,
shown when the flag is on, the API lists `keys-to-remove`, and the owner has at least one open record.
One band however many records are open; the button removes each in turn.

- Text is ink. Nothing in it is blue: it isn't a record the owner can check (principle 08).
- The button is ink on a hairline, not a `--press` fill. The page under it keeps its one `--press`
  verb (principle 12).
- The band can't be dismissed. It ends when the key is gone or expires, at most 90 days.
- The button calls `revokePublishAutomation` with the record's own addresses (or
  `removeAutomationSessionKey` when the record has no authorization uid), then `check`. If the wallet
  step fails, it calls `check` anyway: the key may already be gone.
- After the key is off, the app asks the EAS indexer for every unrevoked PublishAuthorization the
  managed account attested for that key (`getPublishAuthorizationFromEas`, attester and recipient
  filters) and revokes each one but the uid the disconnect already revoked, signed by the managed
  account. The uids come from the indexer, not from the server or the record. A lookup or revoke that
  fails is logged and doesn't fail the removal: without the key an authorization can't publish, and it
  expires with the grant.
- The band shows only with a billing session; it doesn't prompt a sign-in on load. Auto-publish needs
  Premium, so on a device where the owner has used billing the session resumes when the wallet
  connects; elsewhere the band appears once they open Settings or Auto-publish.
- The connected managed account comes from `getConnectedManagedAccountAddress`. Until it resolves the
  band offers no button. When it isn't the record's, the band states which account holds the key and
  offers no button (principle 15).
- With several records, the button removes them in turn and stops at the first wallet step the owner
  declines or that fails; the band then shows what is left.
- When `check` answers 503 after the wallet step succeeded, the band says the wallet removed it and
  PermaPress will confirm it on the next load, and the record stays open until a read succeeds.

### Behind a flag

`owner-removes-key` in both `features.json` files, on in `development`, `preview` (web) and
`staging`. The web entry lists the `keys-to-remove` capability. The API lists that capability only
where the flag is on, and its two views answer 404 elsewhere. The model, migration, admin action and
incident command change ship ungated (0291: a flag doesn't hold back a migration).

## Alternatives

- **A status on the grant (`owner_must_remove`), and `prepare` refuses to rotate a grant in it.**
  Less to build. An owner who ignores the notice can't use Auto-publish until they act, and the
  record of the old key still lives on a row whose job is the current key.
- **The app checks the chain and tells the server to close the record.** Less server code, but
  "removed" would rest on the app's word, and support's view would be only as fresh as each owner's
  last sign-in. With the server reading, a key removed some other way closes on the next read.
- **Point the notice at Disconnect automation.** Two steps instead of one. Disconnect acts on the
  current grant and turns off every pipeline, so after a re-enrol it would remove the new key and
  leave the exposed one.
- **Set the grant back to `active` by hand.** It shows Auto-publish running when the server can't
  use the key, and it needs an operator for each owner.

## Consequences

- The incident command no longer leaves the owner without a control, and its JSON output is no
  longer the only copy of the old key's address.
- A grant an operator set back to `active` by hand gets the admin action once this ships.
- The API gains a second chain reader beside `handles/chain.py`. The two should share the RPC helper.
- A key `prepare` replaced for an executor change is left on the account as before. That rotation
  could open a record too; not done here.
- The band is the first surface shown across the whole authoring app. Another one would need a rule
  for which shows first.

---

*2026-12-09: the Context, the Argued-in line and two lines in Alternatives and Consequences were
generalised for publication. The Decision is unchanged.*
