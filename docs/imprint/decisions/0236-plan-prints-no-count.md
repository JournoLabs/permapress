# 0236 — Plan prints no count until Seed exposes the publish graph

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — code audit (G07-11); decided by Keith
- **Supersedes** — in [0124](./0124-plan-is-a-publish-preview.md), the counts in *Would write {n}
  attestations and {m} Arweave transactions for this item.*, and "counts" in *The lists, counts,
  and “no invented ids” honesty of 0123 stand*. Principle 61's "would-write count".
- **Extends** — [0123](./0123-run-test-is-a-plan-guest.md)'s *Counts only when observed from this
  sample*, [0232](./0232-plan-would-hold.md)

## Context

0124 put a count in Plan's summary, and principle 61 required it. The app built the count from
the rows `composeFeedMapTestPlan` lists: a Post seed and a Version, so every mapped post read
*Would write 2 attestations*. Seed attests each property value in the same request, and each
storage seed (the `html` upload, each file) is attested too, so a mapped post writes many more.
The Arweave number has the same source: rows the app expects, not the uploads Seed would make.
Principle 14 forbids a number the product can't observe, and 0123 already said counts appear
only when observed. Counting properties in the app would need Seed's empty-value and storage
rules and would drift from them. 0232 left this open.

## Decision

**Plan's would-write summary has no number: *Would write the attestations and Arweave
transactions below for this item.*** Heading, Attestations list and Arweave list are unchanged.
*Would skip* (0141) and *Would hold* (0232) are unchanged.

The count comes back, as Seed's number, once the SDK exposes the graph a publish would write
("Change request: publish cost estimates a host can show without rebuilding them"). That will be
a new record.

## Alternatives

Count the mapped properties in the app — refused; it copies Seed's rules for which values attest
and which go to storage, and a copy drifts.

Keep the Arweave count and drop only the attestation count — refused; it is built the same way,
and a sentence with one trusted number and one missing reads as if the missing one were zero.

Drop the summary sentence — refused; 0124's shape (heading, one sentence, two lists) stands, and
*Would skip* and *Would hold* use that slot.

## Consequences

- `testPlanSummary(n, m)` goes; `TEST_PLAN_SUMMARY` is the one sentence, and `SamplePageGuest`
  falls back to it.
- The Attestations list still names the Post seed and its Version, not each attestation. A reader
  can count its two rows; the list is what records the item becomes, not a tally.
- Principle 61 no longer names a count.
