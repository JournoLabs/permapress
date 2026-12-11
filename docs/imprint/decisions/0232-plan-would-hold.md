# 0232 — When the dry run holds this sample, Plan is Would hold

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — code audit (G07-11)
- **Extends** — [0124](./0124-plan-is-a-publish-preview.md), [0141](./0141-plan-would-skip-when.md), [0184](./0184-a-name-nobody-assigned-holds-its-item.md)
- **Does not edit** — [0124](./0124-plan-is-a-publish-preview.md)

## Context

Run test on a saved pipeline asks permapress-api to dry-run the sample (`/test`). Ingest holds an
item that would publish without a required field, or under a name nobody assigned (0184), and the
dry run says so: its run is `held`, with the held sentence in `error`, and `missing` names the
empty fields. Plan ignored that. It composed the would-write sentence and both lists locally, so
the guest said *Would write …* for an item the Runs list, a line below, showed as held.

## Decision

**If the server's dry run holds this sample, Plan's heading stays *Publish preview*. The summary is
*Would hold.* followed by the run's held sentence. The attestation and Arweave lists are omitted.**
The mapper *Last test* fact says the sample would hold. A Plan composed without the server (a draft,
or `/test` failing) is unchanged.

## Alternatives

Keep the would-write lists under a held summary — refused, as 0141 refused them for a skip: the
product will not perform those writes for this item until someone acts.

Compose the held check in the app — refused; `missing_required` and the authors step are the
server's, and a second copy would drift.

## Consequences

- `composeFeedMapTestPlan` accepts `held` and returns empty lists with the held summary.
- `FeedPipelineTestResponse` names `missing`.
- The would-write count itself is untouched. It still lists two attestations although Seed attests
  each property too (G07-11); principle 61 requires the count and principle 14 forbids a number the
  product can't observe, so that is a decision still to make.
