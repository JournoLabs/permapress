# 0309 — Seed splits a Publish too large for one transaction, inside its run

- **Status** — Accepted
- **Date** — 2026-11-26
- **Argued in** — no study — decided in review
- **Supersedes** — [0308](./0308-a-large-publish-goes-out-in-parts.md)

## Context

0308 had PermaPress plan a large Publish into parts and send each as its own run, with cost
constants nobody had measured. Seed 0.8.3 (SDK ADR 0036) sends a publish through the publish
contract that is too large for one transaction as several `multiPublish` transactions in the same
run. Each part is cut to fit the RPC gas estimate under the lower of `maxPublishGas` and the block
gas limit, later parts refer to earlier parts' seeds by uid, and `PUBLISH_TOO_LARGE` now means one
item, or one cycle of references, is too large for a transaction on its own. `checking` refuses
that case before any upload is paid for. The same release replaces a run parked after a failed
attestation when the seed is published again, reusing its uploads.

## Decision

**A large Publish is one run, and Seed decides how many transactions it takes.**

- **The planner and runner are removed**: `publishPlan.ts`, `publishInParts.ts`,
  `tooLargeItemMessage`, the "Publishing part N of M" label and the `stopPublish` after a failed
  part. The chip's Stop follows `run.canStop` again.
- **`runPublish` keeps its order**: address, `beforePublish`, each edited child published first as
  its own run (`publishItemsFirst`), then one run for the item. A child's run that fails is left
  parked for Retry. The next Publish replaces it.
- **`PUBLISH_TOO_LARGE` copy says which case it is.** Seed's message names the item by local id,
  which the author can't read. For one item: *one item in this publish is too large for a
  transaction on its own … Remove some of its text, then publish again.* For a cycle: *items in this
  publish that refer to each other are too large for one transaction together …* An unrecognised
  message falls back to the general line. None of them says to publish drafts first.
- **The number of transactions is not shown**, before or during the run. Seed's
  `expectedPublishTransactions` is the local estimate's count, and the RPC estimates at the send can
  raise it. On the test chain it said 3 for a Portfolio that went out in 4, and 2 for a Publication
  that went out in 4. Principle 3 rules out showing it.

## Alternatives

- **Keep 0308's planner in front of Seed's split.** It would cut parts Seed now cuts better, from
  constants that were never measured, and show one run per part in Activity.
- **Show `expectedPublishTransactions` as "about N transactions".** A lower bound labelled as an
  estimate is still a number the product can't observe at the time it shows it.

## Consequences

- A large Publish is one row in Activity, and siblings share a transaction.
- Parts that landed stay on chain when a later part fails. Publishing again replaces the parked run
  and goes on without uploading again; each seed is created once.
- An item refused as too large is refused before its uploads when `checking` sees it. A chain whose
  blocks are smaller than the local estimate assumed refuses it after the upload, still before any
  send.
- `live:publish-large` ran on the twin (OP Sepolia forked under chain id 31337) on 2026-11-26.
  Every part that landed fit: Seed sent each with 1.3 times the node's estimate, which came to
  1.345 to 1.360 times its `gasUsed`, and no gas limit was over 16,000,000. The default Portfolio
  (4 sections × 4 clips, 37 seeds) went out in 5 parts, four of 9 seeds, 31 attestations and 5,504
  attested bytes (gas limit 15,938,695, `gasUsed` 11,846,332, 74.0% of the ceiling) and one of 1
  seed (930,480 used). All 37 seeds were created; Seed's `expectedPublishTransactions` said 3.
- That holds only when Seed can read the node's estimate. When it can't (a timeout, a rate limit,
  an error it doesn't recognise), it treats the part as fitting and sends it with 1.3 times its
  local floor. On the twin the first run did that: a 15-seed part went out with a 15,449,512 limit,
  needed 20,513,568, and reverted after 14,968,531 gas. The fork took 36 to 154 seconds per estimate
  against viem's 10-second default, and Hardhat's "doesn't have enough funds" wording for an
  unfunded ManagedAccount isn't one Seed recognises. Written up in
  "Change request: a split part whose gas estimate can't be read is sent as if it fits". The script now funds
  the ManagedAccount and gives Seed's RPC client 300 seconds on the twin. The fork is slow because
  it fetches each new storage slot from OP Sepolia; estimate times on OP Sepolia itself were not
  measured. The app has no workaround: a slow or rate-limited RPC would send it down the same path.
- The test chain charges less than the real chain, by 3% to 8%: 11,464,744 against 11,846,332 for a
  9-seed Portfolio part, 860,120 against 930,480 for the 1-seed part, and 0.938 to 0.976 for the
  Post's parts. The shortfall is about 70,000 for a one-pair part and 380,000 for nine pairs, so it
  sits in the per-pair cost. Raising `CHAIN_GAS.NEW_PAIR` in `packages/app/test/chainGas.ts` from
  350,000 to 430,000 makes the test chain charge at least the measured `gasUsed` for all seven parts
  that landed, so `NEW_PAIR` is now 430,000 and the CI tests cut parts no larger than the twin
  allows.
- A part failing partway, then Publish again, behaves as the second bullet says. With
  `--post --fail-part 2`, the large Post (26 authors, 29 seeds) sent part 1 (9 seeds, landed) and
  part 2 at half its gas (8 seeds, reverted), with one upload batch. Publish again replaced the
  parked run, uploaded nothing, and sent the 20 remaining seeds in 3 parts; 9 + 20 seeds, each
  created once. On the twin this needs the RPC to answer a reverted send with its hash, as a real
  node does: Hardhat's automine returns the revert as an error from `eth_sendRawTransaction`,
  Seed can't tell whether that transaction is on chain, and the next Publish is refused with
  `attempt_open`. The app offers **Publish anyway** for an open attempt with no run; that path was
  not tried on the twin.
- Seed's failure message after some parts landed is the one-transaction text in 0.8.3. A later
  release says "N of M parts are on chain"; the copy here doesn't depend on either.
