# 0193 — How publishing works is three cards, one idea each, with an animation of the mechanism

- **Status** — Accepted
- **Date** — 2026-10-13
- **Argued in** — no study — click-through `prototype/permapress-imprint-onboarding-app.html` (How it works → Cards)
- **Supersedes** — —
- **Extends** — [0165](./0165-motion-tokens.md), [0167](./0167-reduced-motion-means-nothing-moves.md), principle 77

## Context

Three things are unlike every other publishing tool and cannot be pointed at: a draft stays on this
device; publishing is permanent and Unpublish does not unsay it; each version is signed, so anyone
can check it. A list of three facts states them. It does not show them.

The research against slides (NN/g, 2020) is about decks that tour an interface before the product is
used. These explain ideas inside the first-run modal. That is a judgement, not a finding: watch how
many authors skip.

## Decision

**Three cards in Start, one at a time.** Each is a stage with an animation, *n of 3*, a headline and
at most three sentences.

1. *Drafts stay on this device until you publish.* A draft types itself into a browser; a boundary
   closes round it; the network beside it stays empty.
2. *Publishing makes that version permanent.* The draft is copied to three places on Arweave; a page
   goes live; then the page dims, *Unpublished*, and the copies stay (principle 19, shown).
3. *It’s signed, so anyone can check it.* A signature under the page; then the page’s fingerprint and
   its record’s, *Same*. No seal: nothing here has a record (principle 08).

- The author paces it. **Next** (the one `--press` fill), **Back**, and **Skip** on every card. Nothing
  advances by itself. **Continue** on the last card, or Skip, reveals the question. Afterwards the
  cards are one line with **Read again**.
- Each animation plays once, two to four seconds, when its card arrives, and ends on a still frame
  that makes sense alone. **Replay** is a quiet word on the stage. Ink and grey on `--wash`: drawing,
  fading, moving into place. No scale, bounce, flash or loop. Under reduced motion, the last frame.
  Each stage has a text alternative.

## Alternatives

- **The three facts as a list.** Drawn (How it works → List). Legal, and kept as the fallback if
  skips are high.
- **Auto-advancing cards.** Refused: the pace is the author’s.
- **Draw the seal on card 3.** Refused: principle 08.

## Consequences

- Inline SVG in `HowCards`, styles in `Start.css`. Animations are CSS keyframes on classes; a stage
  remounts to replay.
