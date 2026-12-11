# 0064 — Follow is an attestation: ink, in the head slot, never a score

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 12 §07
- **Supersedes** — —

## Context

Follows will be their own EAS attestations, readable the same as every other fact on a public
identity page. A new Follow can be created from that page if the visitor is logged in. They are not
a premium feature. The feature does not exist yet. Twitter, Mastodon, Lens and Bluesky will all be
waiting, the day it ships, with an argument for putting a blue pill and two follower scores in the
head. The page will restyle around them unless the refusals are already on paper.

Study 09 left the head action slot empty on someone else's identity, for want of anything to do.
That is the slot.

## Decision

**Follow is an attestation. It lives in the head action slot, in ink. It is never blue, never a
score, and never a privilege.**

The slot, by visitor:

| visitor | head slot |
| --- | --- |
| logged out | empty — a Follow that cannot follow is an action the product cannot perform |
| logged in, not following | **Follow**, ink pill. Seals a Follow attestation naming this identity |
| logged in, following | **Following**, quiet pill. Unfollow retracts the attestation |
| the owner | empty — you cannot follow yourself; Edit is in the masthead |

Unfollow is an honest verb: unlike "Unpublish", this is a thing the medium can do. Undo beats
confirm — a toast with Undo, which reseals.

Follower and following *counts* stay off the profile even once they are observable. A count of
people who have sealed a Follow naming Mara is a real number and not a reason to open or close a
byline. Recency of work is. The graph is inspectable at `/identities/{id}/following` and
`/identities/{id}/followers`, as directories of identity rows, not as tabs on the profile and not
as numbers in the fact line.

Follows are not premium. Identity pages are never restyled by premium. Paid follow (Lens follow
modules) is refused.

Chrome never carries Follow. The head never carries Sign in. Both session-aware slots hydrate from
the same connected wallet as one client island. Principle 28 was written for sealed documents; this
page is a live index.

The page that ships first has an empty slot. That emptiness is a fact, not a missing feature.

## Alternatives

- **Twitter's head, with numbers we can prove.** Rejected: blue Follow, invented handle, tabs, and a
  follower score that does not change whether you would read her.
- **Follow in the masthead.** Rejected: the masthead is chrome; Follow is an action on this person.
- **Follow when logged out, opening Sign in.** Rejected: principle 15. njump does not pretend.
- **Show the counts because rule 14 now permits them.** Rejected: observable is not the same as
  earning a place. Large numbers in ink at 700 are designed to win.

## Consequences

- The Follow attestation schema is still unspecified. Study 12 §12 assumed unfollow-as-revoke and
  one live Follow per sealer/subject pair. That is a product question for whoever builds it.
- Study 10's author card may grow this pill; that is an amendment to study 10, not a second Follow
  on this page.
- Principle 38.
- AGENTS.md's "no follower counts" remains in force, now as a refusal of a score rather than of an
  unobservable number.
