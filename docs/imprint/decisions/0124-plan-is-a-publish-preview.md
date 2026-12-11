# 0124 — Plan copy is a publish preview, not a lecture

- **Status** — Accepted; the counts in the would-write sentence **superseded by
  [0236](./0236-plan-prints-no-count.md)**
- **Date** — 2026-09-24
- **Argued in** — no study — decided in review (Plan guest copy)
- **Supersedes** — [0123](./0123-run-test-is-a-plan-guest.md)’s Plan lead (*This test does not seal*), pipeline sentence (*If you turn the pipeline on…*), already-sealed / Save-or-Turn-on facts on Plan, unbound-authors sentence on Plan, and “say so when the test was local” on the guest
- **Extends** — [0123](./0123-run-test-is-a-plan-guest.md)

## Context

0123 put honesty sentences on Plan that named **seal**, **Save**, and **Turn on**. Those
verbs belong on the mapper commit row and the 0122 confirm. On the guest they read as
a lecture about a process the author is not taking.

## Decision

**Plan’s heading is *Publish preview*. Under it, one sentence: *Would write {n}
attestations and {m} Arweave transactions for this item.* Then the two lists.**

Plan does not say seal, Save, or Turn on. Already-sealed names, unsealed 0122 drafts,
unbound authors, and local composition stay off this view. The mapper *Last test* fact
and the 0122 confirm still carry those jobs.

The lists, counts, and “no invented ids” honesty of 0123 stand.

## Alternatives

Keep the 0123 lead and pipeline sentence — refused; they name verbs this view is not
offering.
Drop the lists and keep only the sentence — refused; the lists are the plan.

## Consequences

- `composeFeedMapTestPlan` returns a heading and a summary, not lifecycle copy.
- `SamplePageGuest` Plan view is heading, summary, Attestations, Arweave.
