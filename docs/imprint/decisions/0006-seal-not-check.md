# 0006 — The attestation mark is a seal, not a check

- **Status** — Accepted; the seal against the name is **superseded on public pages by [0280](./0280-the-seal-leaves-the-name-on-public-pages.md)** (it stays in the record panel and the authoring app)
- **Argued in** — study 03 §02, §03
- **Supersedes** — —

## Context

Every product in this space reaches for a check mark. The check has a settled meaning on social
platforms: *someone with authority looked at this and approved it.*

That is not the claim PermaPress makes. **An attestation isn't an approval — it's a record, and the
whole point is that you don't have to trust anyone about it.** A check invites the reader to trust an
authority; the attestation exists so they don't have to. Borrowing the check would make the strongest
thing about the product read as the weakest.

## Decision

An **octagon with a recessed dot** — a wax seal, the impression left by pressing something into a
surface. Drawn in `--seal`, never below 15px, never in any other colour. See
[0008](./0008-seal-blue-0f6fde.md), [0009](./README.md).

The mark sits **against the name**, not in a status column, because attestation is a property of the
name rather than a workflow state. See [0005](./README.md).

## Alternatives

Four candidates were drawn and judged at working sizes. The seal won on meaning first and legibility
second: at 15px an octagon still reads as a pressed impression, while the alternatives either
converged on the check mark's silhouette or lost their distinguishing feature.

## Consequences

- **The 15px floor is a hard constraint, not a preference.** An octagon at 12px loses its facets and
  rounds toward exactly the shape this decision exists to avoid.
- It gave the theme its name: *Imprint* — a publisher's mark, the impression a seal leaves, and a
  thing pressed permanently into a surface, all three of which the product actually is. See
  [0010](./README.md).
- The wordmark should probably borrow the octagon. It hasn't been drawn; see
  [`open-questions.md`](../open-questions.md), where it is the longest-standing open item in the
  system.
