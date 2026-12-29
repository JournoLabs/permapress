# 0353 — Covered does not say who pays

- **Status** — Accepted
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — [0130](./0130-covered-still-names-the-dollars.md)'s sentences that name a community wallet
- **Extends** — [0129](./0129-estimate-is-a-fact-beside-publish.md), [0348](./0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)

## Context

0130 has the cost panel say *A community wallet is paying this snapshot*. There is no community wallet.
The app shows the sentence whenever the author pays nothing, and by default that is because Thirdweb
sponsors the gas and the upload service pays for storage. No community wallet is being built, so the
sentence would stay untrue.

Who should pay for an attestation is still open question 24, and 0348 already keeps the payer off the
claim screens.

## Decision

**The estimate says what the author pays and which leg is covered. It names no payer.**

| Where | Words |
| --- | --- |
| Panel foot, both legs covered | *You pay nothing for this snapshot. It costs about $0.12 at today's markets.* |
| Panel foot, record covered | *Estimate. Markets move. The record is covered.* |
| Panel foot, storage covered | *Estimate. Markets move. Storage is covered.* |
| A confirm that already exists | *Covered. You pay nothing to publish these.* / *Covered. You pay nothing to publish this snapshot.* |
| Accessible name of the control | *Publish is covered* |

The rest of 0130 stands: **Covered** in the slot and as the heading, the dollars always in the panel,
and *Free*, *Sponsored*, *Paymaster* and a strikethrough refused.

## Alternatives

- **Name PermaPress as the payer.** Rejected. The app knows only that the author isn't paying, and
  another build or chain can have another sponsor.
- **Keep the sentence for when a community wallet exists.** Rejected. It is shown now, and it is untrue
  now.
- **Omit the estimate when it is covered.** Rejected by 0130: an empty slot reads as no cost.

## Consequences

- Principle 68 no longer mentions a community wallet.
- If a shared wallet ever pays, naming it takes a new record and a payer the app can read (open
  question 18).
- Study 22 and its prototype keep the old sentences.
