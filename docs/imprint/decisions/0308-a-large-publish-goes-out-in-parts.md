# 0308 — A Publish too large for one transaction goes out in parts

- **Status** — Superseded by [0309](./0309-seed-splits-a-large-publish.md)
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review
- **Supersedes** —

## Context

Seed 0.8.1 sends a root and every draft reachable from it in one `multiPublish` transaction. A
portfolio edited to add four clips needed about 16.15M gas against a limit of 16M, and Publish
refused with `PUBLISH_TOO_LARGE`, after the Arweave uploads had been paid for. Publishing again
fails the same way. Raising the limit is not available: EIP-7825 caps a transaction at 16.7M gas,
and `maxPublishGas` already sits under it. A chain whose blocks hold less than `maxPublishGas`
lowers the limit further, because Seed uses the lower of the two.

## Decision

**When a Publish is estimated to be over the budget, it goes out as several runs: draft children
first, the item being published last.**

- **A part is one draft item and its draft subtree**, published as its own run in `patch` mode. The
  planner (`publishPlan.ts`) cuts the largest child subtree of an over-budget node until the node
  fits, so parts come out children before parents. The runner (`publishInParts.ts`) starts each
  part and waits for it before starting the next. The item the author clicked publishes last, in
  the mode they chose, and refers to the parts by uid.
- **Each edited child published first (`publishFirst`) is planned the same way**, on its own graph,
  and its parts run before its own run. Its run keeps the sentences it had before parts.
- **No part runs unless the item's own run could follow it.** An open attempt on the item, a run
  Seed already holds for it, or a graph with unpublished related items, broken references or
  missing embedded images sends the item's run alone, so it refuses as it does without parts. A
  graph read or plan that throws does the same.
- **A draft shared by several parents belongs to the first part that reaches it.** Later parts and
  the last run refer to it by uid.
- **Parts that landed stay published when a later part fails.** The Publish stops and says how
  many parts were published. For a part whose run was stopped (below), it says Publish can be
  clicked again; for an unsettled attestation or a failed removal it says to Retry in Activity
  first. The next Publish plans from the new graph, which no longer holds the published parts.
- **The budget is `limit / 1.3 × 0.85`**: `limit` is the lower of `maxPublishGas` and the latest
  block's gas limit, as Seed's `publishGasLimit` takes it; 1.3 is Seed's headroom on its node
  estimate; 0.85 leaves a 15% margin for the planner's estimate being low. At 16M that is
  10,461,538. The block read times out after 5 seconds and the limit falls back to `maxPublishGas`.
- **The planner prices a node** at 200,000 for a new seed, 150,000 for a new version and 140,000
  for each attestation, plus 710 gas per encoded byte and 80,000 per transaction. A seed and its
  version together are at Seed's floor for the pair (`GAS_PER_NEW_PAIR`, 350,000). None of these is
  measured. A storage transaction id is priced as a 43-character string, 128 bytes encoded.
  Removals are not priced.
- **Progress reads "Publishing part N of M"**, counting the planned parts only, and the chip has no
  Stop while it shows. Text only, no new colour or control. Each part is its own run in Activity.
- **An item over the budget on its own is refused before anything is uploaded**, with copy naming
  "This {type}" or "A {type} in this publish". With today's schema this is not expected on OP
  Sepolia: Seed's schema validation defaults Text to a 255-character maximum, and images, files and
  Html attest as storage references. The refusal guards later schemas and chains with small blocks.
- **A failed part's run is stopped** (`PublishManager.stopPublish`) when it ends in
  `attestationFailureRecoverable`, `attestationFailureRecoverableDirectToEas` or `failure`, so
  Publish again is not refused as `in_progress`. Attempt rows still stop a second attestation of
  the same part. A run with an unsettled attestation, or one parked in
  `retractionFailureRecoverable`, is not stopped; the message tells the author to Retry in
  Activity.

## Alternatives

- **Split inside one run, in Seed.** Right in the long run: one run, one row in Activity, siblings
  sharing a transaction. It needs a Seed release that sends several `multiPublish` transactions and
  fills cross-transaction references from earlier receipts. Asked for in
  "Change request: split one publish into several transactions"; the planner and
  runner are removed when it ships.
- **Refuse with advice.** What Seed 0.8.1 does. The author is told to publish related drafts first
  and has no way to know which.
- **Raise `maxPublishGas`.** Not available: see Context.

## Consequences

- A large Publish shows several runs in Activity instead of one.
- Draft children become public records before the item that names them. If a later part fails, they
  stay public and the item does not exist yet.
- Each part is one item and its draft subtree, so siblings cannot share a run: a Post with 16 draft
  authors goes out as about 17 transactions. The SDK split removes this.
- The estimate is local. A run that still reaches the limit stops with `PUBLISH_TOO_LARGE`, and the
  copy says publishing again will stop the same way and to publish some related drafts on their
  own first.
- The planner under-estimates in two known places: removals, and an item's own re-uploaded storage
  transaction (a Post's archive), about 146k gas per such item. A storage seed's or embedded
  image's upload is always counted, including when it has a uid.
- The cost constants are placeholders. CI prices gas with a pessimistic stand-in chain whose
  constants are its own (350,000 per created seed and version, 130,000 per attestation, plus
  calldata and attested bytes), not measurements; for every e2e part it charges between 3.7% under
  and 0.2% over the planner's figure, and the largest gas limit sent was 13,591,562. That shows the
  planner fits the stand-in, not the chain. `live:publish-large` must run on the twin before parts
  are relied on on staging. If real gas is lower, a Publish goes out in more parts than it needs.
- A Publish reads one graph per edited child published first and one for the item, and the latest
  block once, before any run.
- An author can't stop a Publish while its parts run; only the item's own run has Stop.
- Stopping a failed part's run drops Seed's kept-uploads retry, so a part with files may upload
  again. Not verified.
