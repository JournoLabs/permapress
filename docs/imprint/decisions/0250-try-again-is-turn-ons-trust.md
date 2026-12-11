# 0250 — Support may Try again with Turn on and an active grant

- **Status** — Accepted
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review
- **Supersedes** — [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)'s **Turn on**
  row, which covered only off → on; [0224](./0224-support-access-ships-first-for-feeds-that-are-off.md)'s
  table for a feed that is on; [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)'s
  *owner only, like Retry*

## Context

Retry and Release took only the owner's billing JWT, but no record said why: 0219 lists Retry
neither as something support may do nor as something it never may. A failed Run on a hands-off
owner's feed stayed failed until the owner opened the page, and those are the owners 0219 exists for.

Support could also assign a name on a running feed (0224), which opens the 0248 release dialog.
Both of its actions called owner-only endpoints, so a support click was refused.

## Decision

**Try again and Release are publishing under the owner's name, so they take the owner's Turn on
switch and an active grant.** It is the same trust and the same check as off → on.

- `POST …/runs/:runId/retry` and `POST …/pipelines/:id/release` accept a support token.
- Without **Turn on**, the server answers `403 {"error": "support_publish_off"}`. Without an active
  grant, `409 {"error": "grant_inactive"}`.
- Support mode draws **Try again**, and the release dialog after an Assign, only when both hold.
  Without them an Assign still writes the name, and the item stays held for the owner.
- Each support retry or release is a `FeedPipelineChange` with `fields: ["retried"]` and the run ids
  in `after`. The owner sees it on the pipeline page and in 0221's email: *Tried failed or held
  items again*.
- **Turn on**'s sentence in Settings says so: *Support can turn an Auto-publish on and try failed
  items again. They then publish under your name.*
- **Check now** and **Cancel** stay the owner's. Neither is needed to recover a failed item.

## Alternatives

- **Keep it owner-only.** Refused: it leaves hands-off owners with Runs nobody will retry.
- **Allow it under Support access alone.** Refused: that switch covers changes to a feed, and an
  owner who withheld **Turn on** has said support may not cause publishing.
- **A fourth switch.** Refused: the trust is the one **Turn on** already names, and wallets that
  hold today's switches would have to choose again.

## Consequences

- An owner who gave **Turn on** before this record now grants slightly more than the sentence they
  read. Retry publishes only items the owner's running feed already took in, under the current map
  and When, and the email reports it.
- A running feed is no longer quite read-only to support. Its configuration still is.
