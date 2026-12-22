# 0320 — A Re-publish publishes only the posts the author's wallet signed for

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review
- **Supersedes** — —; the one exception to [0149](./0149-off-means-missed.md), and extends
  [0118](./0118-save-test-turn-on.md) and
  [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)

## Context

By 0149 Auto-publish publishes only what arrives while it is on, so an author who joins with years
of posts gets none of them. Re-publish reads that back catalogue from the site they publish on and
publishes it through their Auto-publish pipeline. Every seal is permanent and costs bytes and gas,
and a catalogue can run to hundreds of posts, some of which the author may not want on the record.
Turning a feed on is consent to what arrives next; it can't stand for consent to a list nobody has
looked at.

## Decision

Nothing a Re-publish found publishes until the author approves a specific set of posts, and the
approval is a signature from the account's wallet.

- **Choosing.** The author chooses everything found, a date range by each post's own date, or posts
  by hand. Paywalled posts can't be chosen. The pipeline's When applies when the pages are read.
- **Testing.** Each approval needs a Run test (0118) since the map last changed. A test that failed
  counts: the author may know that post is the odd one.
- **Signing.** The app shows the batch: how many posts, the site, the publication, the names the
  author rule would hold, and a hash of the posts' addresses. The wallet signs that text
  (`personal_sign`, as at sign-in). The server rebuilds the batch and refuses the approval if the
  posts, the count or the text differ, or if the signer isn't the signed-in wallet. A signature is
  good for 30 minutes. The same signature sent twice approves once.
- **Batches.** An approval is a batch. Choosing more later and approving again adds only posts not
  yet approved. At most 500 posts per Re-publish and 2,000 per wallet in 30 days.
- **Only what was signed.** A post starts publishing only if an approval names it. Held posts wait
  for the author as on a feed (0248). Pause stops new posts after the one publishing; Resume needs
  a new test if the map changed meanwhile and an active Auto-publish key; Cancel needs no Premium.
- **Duplicates.** A post Auto-publish or another Re-publish has already published or queued for the
  publication is skipped, and a feed item a Re-publish of the same pipeline holds is skipped by the
  feed's poll.

## Alternatives

- **Approve with a button, no signature.** Refused: the approval would rest on a session token, and
  the wallet is the account's identity. A signature also leaves a record of exactly which posts
  the author agreed to.
- **Turning Re-publish on as a feed is turned on.** Refused: it publishes a list the author hasn't
  read, which 0149 exists to prevent.
- **Create every run at approval.** Refused: hundreds of runs would appear at once and sit in the
  publish queue ahead of feeds. Runs are created one at a time as each post starts (0322).

## Consequences

- The wallet signs again for each batch. Wallets that sign as a smart account aren't accepted yet,
  as at sign-in.
- Stand-ins ([0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)) aren't offered for
  a Re-publish yet. A name nobody assigned holds, publishes under a chosen identity, or publishes as
  a name only, and the signed text counts no stand-ins until they ship there.
- A Re-publish runs whatever the pipeline's on/off state; it checks Premium, the key and its own
  pause. Premium ending pauses it and names it in its email (0222). A Re-publish that finishes, or
  stops because its key isn't active, emails the author unless they turn that email off.
- Bytes uploaded and gas used are recorded per post, so the limits can be set from data.
