# 0313 — A support request restores Auto-publish after the server's key is exposed, and one press removes the old key, reconnects and turns the named feeds back on

- **Status** — Accepted
- **Date** — 2026-12-09
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0261](./0261-a-support-request-is-one-press-by-the-owner.md) (the action registry
  and the one press), [0301](./0301-an-exposed-key-is-removed-by-its-owner-from-one-notice.md) (the
  removal record and the chain read), [0149](./0149-off-means-missed.md) (Turn on reads a baseline)

## Context

When the server's keys may be exposed, `revoke_for_exposure` (the incident command, or the admin
action **Ask the owner to remove this key**) opens a `SessionKeyRemoval` for the grant's key, marks
the grant `revoked` and turns off every feed the wallet has on that chain (0301). The owner gets
the removal band. To get Auto-publish back they then have to find each feed and press **Turn on**,
which enrolls a new key. Nothing tells them that, and support can't do any of it for them:

- Support mode can turn a feed on only while the owner's grant is active (0219, 0224). The grant is
  revoked.
- A support request can't ask for **Reconnect automation**. Its check reads every revoked grant as
  the owner's own Disconnect: *Reconnecting is theirs to start.* It has no way to tell a revoke the
  server made from one the owner made.
- The registry has no action that turns a feed on, and **Try failed items again** only takes runs
  on a feed that is on.
- `revoke_for_exposure` leaves `off_reason` blank, so nothing records which feeds it turned off.

So an owner who wants their feeds back is walked through it by email, as 0261 set out to end.

## Decision

**Two actions join 0261's registry and one changes, so a support request can carry the whole
recovery. The owner reads each one, presses once, and their account does the rest. Support still
can't enroll a key or remove one: the press is the owner's.**

### Registry order

Run order is registry order, so the old key is off the account before a new one goes on, and the
new key is on before any feed that publishes with it.

| order | key | owner reads | runs | done when |
| --- | --- | --- | --- | --- |
| 1 | `remove_old_key` | **Remove the old key** | for each of the wallet's open removal records, 0301's `revokeFor` with the record's addresses, then `check` | the wallet has no open removal record on this chain |
| 2 | `renew_automation` | **Reconnect automation** | unchanged: enrolls a new key; never changes a feed | unchanged: the grant is active, unexpired and on the current executor |
| 3 | `turn_feeds_on` | **Turn {n} {feeds} back on**, with their names | the owner's Turn on for each named feed, which reads its baseline (0149) | every named feed is on, or deleted |
| 4 | `retry_failed` | unchanged | unchanged | unchanged |
| 5 | `support_access_on` | unchanged | unchanged | unchanged |

### `remove_old_key`

- **Available** when the wallet has at least one open `SessionKeyRemoval` on this chain and the
  `owner-removes-key` flag is served. The admin form's fact names how many keys and when each was
  opened. It never shows `reason`.
- **Owner reads:** *PermaPress stopped using the key it held for your account. This takes that key
  off your account, so a copy of it can't publish as you. It publishes nothing.*
- The runner removes every open record the API lists when the step runs, not the ones open when
  the request was made. It is the band's removal, and records it finds closed `gone` are skipped.
- The step needs the wallet, as `renew_automation` does. Resume reconciles from the server's check
  and repeats only the records still open, because a removal that landed and wasn't checked yet
  shouldn't ask the wallet again.
- A `check` that answers 503 after the wallet step succeeded fails the step and says what 0301's band says in that case: the wallet removed the key and
  PermaPress confirms it on the next load. The run stops there; **Try again** starts from this
  action.
- While a request with this action is open, the band stays as it is. The band and the request
  remove the same records, so whichever the owner presses first closes both.

### `renew_automation` after an exposure

The check reads a revoked grant as the server's revoke when a `SessionKeyRemoval` on this chain
names the grant's current `session_key_address`, open or closed. The owner's own Disconnect never
opens one, so a grant the owner disconnected still answers *Reconnecting is theirs to start.*

- **Fact for staff:** *Needed. The key was revoked when PermaPress stopped using it ({date}).*
- **Owner reads**, for this case only: *PermaPress replaced the keys it holds, so the key on your
  account no longer works. This puts a new key on your account. It publishes nothing.* The executor
  case keeps its sentence. The two are fixed text in the registry, chosen by the check, not by
  staff.
- The runner already removes the key a new one replaced, using the grant as it was before
  enrolling. That grant is the exposed key, which `remove_old_key` has just taken off, so the
  runner skips the revoke when the old key has a removal record. Revoking it again would be a
  second wallet prompt that fails.

### `turn_feeds_on`

- **Staff pick the feeds.** The form lists the wallet's feeds on this chain that are off, with
  their name, feed address and when they went off, and ticks those whose `off_reason` is
  `key_exposed`. Staff may tick or untick any of them. A feed that is on, or that the owner
  deleted, isn't listed.
- **Available** with Premium and at least one off feed. Like **Try failed items again**, it can't
  be asked for without a working key unless `renew_automation` is ticked too.
- **Owner reads** the feeds by name, then: *These were turned off when PermaPress stopped using
  your old key. Each publishes what arrives in its feed from now on. Items that arrived while it
  was off aren't published.* The verb is *Turn {n} {feeds} back on*.
- The runner calls the owner's `PUT /api/auto-publish/pipelines/:id` with `enabled: true` for each
  named feed, the same call **Turn on** makes after enrolling. A feed already on is not an error. A
  feed whose baseline can't be read (502) fails the step with the feed's name, and earlier feeds
  stay on.
- `revoke_for_exposure` sets `off_reason = key_exposed` and `turned_off_at` on the feeds it turns
  off, so the form can pre-tick them. Feeds it turned off before this ships have a blank
  `off_reason`, and staff tick them by hand.
- The Auto-publish list shows a feed off for `key_exposed` as *Off: PermaPress stopped using your
  old key.* and nothing else. **Turn on** stays where it is.

### What support can and can't do

Staff tick the actions and pick the feeds. They write none of the words. A support token still
can't call `keys-to-remove`, enroll a key or turn on a feed whose owner has no active grant. The
request sits in the owner's sidebar until they press, and **Not now** leaves every feed off.

## Alternatives

- **Let support turn the feeds on once the owner reconnects.** Two contacts with the owner instead
  of one, and support turning a feed on needs `can_turn_on`, which most owners never gave.
- **Turn the feeds back on automatically when the owner reconnects.** The owner never agreed to it
  on the screen that did it, and an owner who reconnected for one feed gets all of them publishing.
- **Remove the key inside `renew_automation`.** One row instead of two, but the owner would read
  one sentence for two wallet steps that do different things, and a request couldn't ask for the
  removal alone (an owner who wants the key gone and Auto-publish off).
- **Clear the revoke by hand and send the existing Reconnect action.** It is what 0301 refused:
  the grant would read active while the server can't use its key, and the exposed key's address
  would be overwritten on the grant row.
- **Publish the items that arrived while the feed was off.** 0149 says off means missed, and the
  owner may have published some of those by hand meanwhile. An owner who wants one can bring it in
  from its link.

## Consequences

- The registry grows from three actions to five, and the modal's verb counts reach *Do all 5*.
  0261's rule that an action never widens access without saying so holds: `turn_feeds_on`
  publishes, and its sentence says what.
- The admin form needs a per-feed picker beside the per-action boxes. `SupportRequest` stores the
  picked feed ids, as it stores `retry_run_ids`.
- `remove_old_key` depends on `owner-removes-key` being served. Until that flag is on in
  production, the action can't be ticked there, and a production recovery still needs the flag
  shipped first.
- `retry_failed` still takes only runs on feeds that are on when the request is made, so it can't
  be ticked alongside `turn_feeds_on` for the same feeds. Letting it name runs on feeds the request
  turns on is left for a later record.
- The request email names every action and every feed, so an owner who reads only the email knows
  which feeds will start publishing.
