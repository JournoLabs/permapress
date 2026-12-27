# 0344 — A post whose worker stops is settled by the server

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review
- **Supersedes** — [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)'s consequence
  that a publish that dies mid-way stays **Publishing…** until someone looks;
  [0263](./0263-a-run-past-its-time-does-not-block-delete.md)'s *Not now* on sweeping stuck runs;
  [0330](./0330-progress-shows-done-of-total-and-the-last-publish.md)'s consequence for a run whose
  worker died; [0158](./0158-delete-auto-publish-is-a-delayed-commit.md)'s note that Pause doesn't
  stop a run, for a queued post past the window
- **Extends** — [0153](./0153-runs-show-state.md),
  [0333](./0333-pause-finishes-cancel-is-a-delayed-commit.md)

## Context

A deploy or a crash can stop a worker while it prepares or publishes a post, or lose the message
that would have started it. The run then read *Preparing…*, *Queued* or *Publishing…* for good.
Try again was refused, and the feed never offered the item again.

0263 put off a sweep because only Delete needed one. 0330 added one for a Re-publish's runs, and
only for those that hadn't reached the queue. A feed's posts had none.

A stopped publish can't be started over blindly, because it may have landed. Every try of a run goes
out under a nonce key made from the run and its try number, and one publish can land under a key. So
the chain can say what became of it.

## Decision

**A run that hasn't moved for the publish timeout plus 120 seconds is settled by the server, and
settling never publishes.** That is 0263's window: seven minutes at the default timeout. A sweep
runs every minute.

| The run was | What the server does | The author sees |
| --- | --- | --- |
| Waiting to be prepared | Sends it to a worker again, if it may go on | *Preparing…*, or **Failed** |
| Being prepared | Fails it | **Failed** |
| Queued | Once nothing is publishing, gives it another turn, in its place in line, if it may go on | **Queued**, or **Held** |
| Publishing | Asks the chain what landed under the run's nonce key | **Published**, or **Failed** |

- **What may go on by itself.** A post no worker had started, for up to 24 hours, while its feed is
  on, or its Re-publish is running or done. A post a worker started and lost waits for Try again.
- **A publish is settled by the chain.** A seal makes the run **Published**, even when the feed is
  off or Premium has ended. Anything else makes it **Failed**, an unreadable chain included. When no
  block was saved nothing was sent, and the chain isn't asked.
- **A new key only after a landed revert.** Every other answer keeps the key, so Try again asks the
  chain first and then sends under the same one. A landing that can't be matched to the post waits
  for support, and Try again is refused.
- **A turn publishes the oldest queued post**, whichever post its message names. A lost message
  costs no post its place. A post past the window that may not go on is held and passed over.
- **A worker writes to a run only while its claim holds.** The claim is one conditional update of
  the run's status and a time. A worker that wakes after the server settled its run changes nothing
  and starts no new send. A seal is recorded whoever holds the claim.
- **A post that may have gone out keeps its place.** A failed, held or skipped run with a saved
  block, or waiting for support, holds its post after its Re-publish is cancelled. Another feed's
  Re-publish skips it as a duplicate until a landed revert frees it. The same feed's next Re-publish
  may take the run over, since it keeps the key and asks the chain first, but not a run waiting for
  support.

**The sentences.**

| When | Text |
| --- | --- |
| Failed, nothing sent | *PermaPress stopped before publishing this post. Nothing went out, so Try again starts clean.* |
| Failed, may have gone out | *PermaPress stopped while publishing this post, and it hasn't appeared on the chain. Try again checks again before publishing, so it can't go out twice.* |
| Failed, part landed | *Only part of this post went out before PermaPress stopped. Try again sends the rest.* |
| Failed, reverted | *The chain refused this post, so nothing was published. Try again sends it again.* |
| Held, over 24 hours | *This post waited more than a day to publish, so PermaPress took it out of the queue.* |
| Held, feed off | *Auto-publish was turned off before this post went out.* |
| Held, Re-publish paused | *The Re-publish was paused before this post went out.* |
| Held, Re-publish cancelled | *The Re-publish was cancelled before this post went out.* |
| Held, Re-publish failed | *The Re-publish stopped before this post went out.* |

A saved block decides between the first two, whichever state the run was left in: an earlier try may
have gone out before this one stopped.

## Alternatives

- **Offer Try again on a stuck run and settle nothing.** Refused. A post that did land would read
  *Publishing…* until its author pressed a button for a post that is already public.
- **Start every stopped post over by itself.** Refused. A post that stops its worker would do it
  again on every try.
- **Have the task queue redeliver a lost worker's tasks.** Refused. It repeats a publish without
  asking the chain, and nothing would settle a run whose message is gone.
- **Give workers longer to stop.** Not now. It adds up to six minutes to a deploy and doesn't cover
  a crash.
- **Keep asking while the chain can't be read.** Refused. Each ask restarts the window, so Delete
  would stay blocked for as long as the chain couldn't be read.

## Consequences

- **A post can still land after the chain showed nothing.** It reads **Failed** while it is public,
  until Try again finds it. If the author has moved to another managed account in between, Try again
  sends from the new account, where the old key doesn't protect, and the post could go out twice.
- Try again stays refused for a cancelled Re-publish's runs. One that landed late is found only when
  the same feed's next Re-publish takes it over.
- Turning a feed off, or pausing a Re-publish, now takes out a post that has waited in the queue past
  the window. It still doesn't stop one that is being prepared or published.
- `mapped` now means a worker is preparing the post. The app already draws it as *Preparing…*, and
  doesn't change.
- Delete keeps 0263's window, and can wait up to one more while the server asks the chain.
- A Re-publish stays running until its stopped posts are settled.
- Runs that may have gone out before nonce keys existed are marked **Failed** and wait for support,
  since nothing on the chain ties them to a post. Some of them sent nothing.
