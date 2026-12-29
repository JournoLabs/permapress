# 0352 — A run no tab picked up says so on its own page and in the inspector

- **Status** — Accepted
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0304](./0304-an-open-tab-takes-over-a-closed-tabs-publish.md),
  [0275](./0275-a-failed-attestation-always-has-a-way-out.md)

## Context

Retry, Dismiss and Send again act on the run the current tab has, so the run inspector and the run's
page in Activity offer them only there. When another tab has the run, both say so. When no tab has
it, they showed no buttons and no reason, while the failure text still said what Retry would do.
0304 has the words for this state, but only on the Running card.

## Decision

For a run waiting for Retry that no tab holds, the inspector and the run's page:

- Show 0304's sentence for it (reload, sign in, or switch account), chosen by the same code as the
  card's.
- Show it only when the card would: after the `'none'` has lasted 5 seconds. Until then there are no
  buttons and no sentence.
- Leave out the sentences about Retry in the failure text. On the run's page the status is
  *Attestation failed* or *Not confirmed yet*, without *click Retry*, and the step is under
  *Failed at*.
- Have no **Reload** button. The card has one.

## Alternatives

- **New words for these two places.** Refused: the state is the card's, and a second sentence for it
  could disagree with the first.
- **A Reload button here too.** Not decided. The sentence names the reload, and the card offers it.

## Consequences

- `noTabWait` in `publishCardRun.ts` picks the sentence for all three places.
- A sentence about Retry added to the failure lines has to start with *Retry*, or
  `withoutRetrySentences` won't drop it.
- Activity's list doesn't read which tab holds a run, so its row still says *click Retry*.
