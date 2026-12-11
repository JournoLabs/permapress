# 0011 — Hues 190–225 are reserved for the seal

- **Status** — Accepted
- **Argued in** — study 04 §02
- **Supersedes** — —

## Context

The same bug appeared twice in three studies, from two unrelated directions.

- Study 01 §04: Salt Line's publication accent in the v5 palette was `#1D9BF0` — the exact value
  reserved for sealed state.
- Study 02 §05: the avatar generator produced initials backgrounds at `hsl(h 62% 46%)` across the full
  wheel, so any display name hashing near hue 200 rendered a circle in a muted sealed blue, five
  pixels from the badge that is supposed to be the only blue in the row.

A better blue does not fix this. A value cannot be both a brand accent and a status signal, and the
signal stops working the moment someone names a publication in blue.

## Decision

**Hues 190–225 belong to the seal and nothing else may enter the band.**

- The fixed publication palette skips it entirely.
- The generated avatar hue function wraps around it rather than clamping to its edges — clamping piles
  names up on the boundary, which is where the confusion is worst.
- Any future colour source — author-uploaded accents, chart series, tag colours — inherits this rule
  before it ships.

## Alternatives

Allowing blue accents and distinguishing the seal by shape alone. Rejected: at 15px, shape is the
thing that degrades first, which is precisely why [0009](./README.md) sets a size floor. Colour is
doing real work at that size and can't be shared.

## Consequences

- Six publication accents rather than an open colour picker. Study 04 §09 flags the ceiling: a network
  of eight titles will collide, and the intended escape hatch is uploading a logo — once artwork
  exists the accent stops appearing in the row at all. **Worth confirming that's the intended pressure
  rather than a gap.** See [`open-questions.md`](../open-questions.md).
- The reservation is a code constraint, not a guideline. It needs to be enforced where hues are
  generated, not documented and hoped for.
