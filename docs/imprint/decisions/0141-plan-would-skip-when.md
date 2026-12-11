# 0141 — When this sample fails When, Plan is Would skip

- **Status** — Accepted
- **Date** — 2026-09-25
- **Argued in** — study 20 §11
- **Extends** — [0124](./0124-plan-is-a-publish-preview.md), [0140](./0140-when-is-a-mail-sentence.md)
- **Does not edit** — [0124](./0124-plan-is-a-publish-preview.md)

## Context

0124 specified Plan as *Publish preview* plus *Would write {n} attestations and
{m} Arweave transactions for this item*, then the two lists. That assumes the
current sample would publish. 0140 adds a pipeline predicate. A Plan that still
lists attestations for an item When would skip is a lecture that is also a lie.

## Decision

**If this sample fails When, Plan’s heading stays *Publish preview*. The
summary is *Would skip*. The attestation and Arweave lists are omitted.**

The test is still one current sample. Multi-item “2 would write · 1 skipped”
is not this record. Plan still does not name seal, Save, or Turn on.

## Alternatives

Keep would-write lists on a skip — refused; the product cannot perform those
writes for this item.

A feed-wide Plan of every item — refused; 0124 is this sample.

## Consequences

- `composeFeedMapTestPlan` accepts `publishWhen` and may return empty lists
  with a would-skip summary.
- `/test` may return `{ skipped: true }` and no bag.
- The mapper *Last test* fact may say the sample would skip.
