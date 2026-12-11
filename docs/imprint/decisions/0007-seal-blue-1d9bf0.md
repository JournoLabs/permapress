# 0007 — Seal blue is `#1D9BF0`

- **Status** — **Superseded by [0008](./0008-seal-blue-0f6fde.md)**
- **Argued in** — study 03 §05
- **Supersedes** — —

## Context

The attestation mark needed a colour, and one colour was reserved system-wide to mean *there is a
record of this and you can check it yourself*. The inherited v5 palette already used `#1D9BF0` for
sealed state.

## Decision

`--seal: #1D9BF0`.

## Why it was wrong

Two failures, found within two studies of each other.

1. **It measures 3.2:1 on paper**, which is below the 4.5:1 floor for text and marginal for a 15px
   glyph carrying the heaviest claim in the product.
2. **It collided with content colour.** Salt Line's publication accent in the same v5 palette was also
   `#1D9BF0` (study 01 §04), and the avatar generator produced initials backgrounds across the full
   hue wheel, so any name landing near hue 200 rendered a circle in a muted version of the sealed blue
   five pixels from the badge (study 02 §05). A value cannot be both a brand accent and a status
   signal; the signal stops working the moment someone names a publication in blue.

The second failure is the more instructive one, because the fix was not a better blue. It was
[0011](./0011-reserve-hue-band.md) — fencing off a hue band so that no generated or author-chosen
colour can ever enter it again.

## Kept because

`#1D9BF0` is the Twitter/X blue and it is the value anyone reaching for "verification blue" will reach
for by reflex. Without this record it comes back.
