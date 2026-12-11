# 0261 — A support request asks the owner for named actions, and one press does them

- **Status** — Proposed; built 2026-11-04 (`permapress-api` `0e87a19`, and the
  `support-request` run on `@permapress/runs`, "Spec: durable runs in the browser")
- **Date** — 2026-10-30
- **Argued in** — no study; click-through
  `prototype/permapress-imprint-support-requests-app.html`
- **Supersedes** — —
- **Extends** — [0191](./0191-first-run-is-a-start-modal.md),
  [0192](./0192-a-step-is-done-when-it-is.md),
  [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md),
  [0241](./0241-a-superuser-may-turn-on-support-access-with-the-owners-agreement.md),
  [0242](./0242-a-confirm-the-page-waits-on-shows-its-run.md)

## Context

Some support needs only the owner's wallet. 0219 puts enrolling the Auto-publish grant out of
support's reach, so an owner whose grant stopped working has to be walked through it by email.

The first case is the executor change. A session key can call only the executor it was enrolled
for, so every grant from before the change fails. Django still calls those grants active, because
`is_grant_active` and `needsEnroll` don't look at the executor. `feed-publish` answers 409 with
*Pause the feed and Turn on again*.

That advice costs the owner items. Turn on re-reads the baseline, so whatever arrives between Pause
and Turn on is missed (0149). Enrolling a new key doesn't need the feed to go off at all.

The next cases are close behind: grants expire after 90 days, and 0219 leaves that unresolved for
hands-off owners. 0241 has a superuser change an owner's switches on their word, when the owner
could agree in the app if the app could ask.

## Decision

**A support request names actions from a fixed list. The owner reads what each one does and presses
once. Nothing runs until they press.**

### The actions are code

The list is a registry in `permapress-api`, not data staff edit. Each entry has a key, the words the
owner reads, a label for staff, a fixed place in the order, and a server-side check that says whether
this wallet needs it. The app holds a runner per key. An action whose key the app doesn't know isn't
offered (principle 15).

**Staff tick boxes. They don't write what the owner reads.** The modal sits in front of a button
that signs with the owner's account without a wallet prompt, so its words are reviewed like any
other product copy, and a stolen staff login can't compose a message that gets a signature.

First release:

| key | owner reads | runs | done when |
| --- | --- | --- | --- |
| `renew_automation` | **Reconnect automation** | enrolls a new session key; leaves every feed as it is | the grant is active, unexpired and on the current executor |
| `retry_failed` | **Try {n} failed items again**, with their titles | the owner's retry on each failed run, after the key | no failed run remains from the list |
| `support_access_on` | **Turn on Support access** | the owner's switch | the switch is on |

An action that publishes names what it will publish. An action never deletes, never touches
billing, and never widens access without saying so in the sentence.

### Django admin

**Support requests** sits beside Support access, and **Ask the owner** on a feed's admin page opens
it for that wallet. A staff user with `add_supportrequest` picks actions and gives a reason. The
form prints each action's fact from its server check, and an action the wallet doesn't need can't be
ticked. It shows the words the owner will read. The reason is for staff; the owner never sees it.

A wallet has one open request per environment (0173), so the owner meets one modal, never a queue.
A second request while one is open is refused on the form: withdraw the first and ask again, which
emails the owner again. The list shows **Waiting**, **Seen {time}**, **Failed: {action}**,
**Done {time}** or **Withdrawn**, and **Withdraw** ends one.

### What the owner sees

The server emails the owner when a request opens, with a link to `/support-request` in the app.
Hands-off owners rarely open it (0221). The email names the actions and never the reason. It gets
its own row in Notifications, **Support requests**, on by default. The link's page signs the owner in,
or asks them to continue so the billing session can start, then opens the request over Posts.

**The modal opens by itself once per request on each device,** after the wallet, session and request
have loaded. It doesn't open in support mode, over Start, on an editor, or during a publish run; the
sidebar block is there instead, and it opens at the next arrival.

It is 0242's confirm:

- **Title:** *PermaPress support needs your OK.* **Lede:** *One press does this.* or *One press does
  both.*, then *Nothing changes until you press.*
- **Rows:** title, sentence, and for a run its state in the right column.
- **Verb,** the modal's one `--press` fill: the action's own verb for one, *Do both* for two, *Do all
  3* for three.
- **Not now** beside it, and the line *Support can't do this for you: it needs your account. Later is
  fine. It stays in the sidebar.*

After the press the actions run in registry order, and the dialog shows each one's state and
seconds. **Hide** replaces Not now, and the run carries on in the Running card
([0262](./0262-no-run-needs-its-dialog.md)). On success the title reads *Automation reconnected* or *All done*
and **Done** closes it, with no toast. A failure stops the run, marks that row with `--fail`, states
the error in ink, then *Anything already done stays done.*, and offers **Try again** from that action.
The run reports the failure to the server, and the admin list shows it when that report arrives.

**Not now keeps the request in the sidebar,** in the block anatomy of 0191: *Support request*, *1
thing waiting on you*, **Open**. It has no Hide, and it leaves when the request does.

**The server decides done (0192).** A press reports what happened; each action's check closes it. An
owner who fixed it another way sees the request close, and one that no longer applies is never shown.

## Alternatives

- **A free-text message field.** Refused: above. If support wants to say more, that's an email.
- **A banner.** Refused as the first surface: it's easy to scroll past, and the request is a decision
  (0159). The sidebar block is the banner's job, after Not now.
- **A blocking modal with no Not now.** Refused: an owner mid-task, or one who wants to ask support
  first, needs to walk away. A broken feed stays broken, not worse.
- **A checkbox per action for the owner.** Refused: the owner came for one button. Support ticks
  only what's needed, and an owner who disagrees presses Not now.
- **Pause and Turn on behind one button.** Refused: it re-reads the baseline (0149), and it would
  turn every feed off first.
- **Support does it from the admin.** Refused by 0219: enrolling signs with the owner's wallet.

## Consequences

- **The press is the consent.** Records that override an owner on their word (0241) should prefer a
  request when the owner can sign in.
- **Django needs the current executor.** Today only the app and `feed-publish` have it. The check for
  `renew_automation` needs `MODULAR_ACCOUNT_MODULE_CONTRACT` in Django's settings too.
- **Django reads the executor from the env file `feed-publish` already reads.**
  `SEED_EXECUTOR_ADDRESS` is `MODULAR_ACCOUNT_MODULE_CONTRACT`, so no deploy changes. Without it,
  *Reconnect automation* can't be ticked and the form says why.
- **The runner enrolls through `helpers/enrollAutomation.ts`,** as Turn on does. Reconnecting is a
  `{ reconcile }` step that asks the server whether the grant is current, because enrolling twice adds
  a second key; no answer parks the run rather than repeating it. The other two actions repeat.
- **An old key stays on the account,** on Turn on today. `prepare_grant` overwrites the session key
  without revoking it. The runner revokes the old key after the new one is enrolled, only when a new
  one replaced it, as Disconnect does. A failed revoke is logged in the browser console and doesn't
  fail the step: the new key works, the old one can't reach the new executor, and the server no
  longer holds it. Staff don't see that failure yet. 0225's notice overclaims until they do.
- **Try failed items again names the runs when the request is made,** up to the 50 newest failed
  runs on the wallet's feeds, and is done when none of them is still failed. It can't be asked for
  without a working key unless Reconnect automation is ticked too.
- **A wallet with no billing session sees nothing.** The request sits behind the billing JWT, and a
  subscriber on a new browser has none until a billing sign-in. The email link starts one.
- **The server can raise these itself later.** The same checks could open a request for every owner
  with a stale or nearly expired grant, which answers 0219's open question. That needs its own
  record.
