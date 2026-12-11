# 0276 — A portfolio's section links travel at a paced scroll, land below the row, and Top sits in the row

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-scroll.html`; decided in review
- **Supersedes** — —
- **Extends** — [0200](./0200-a-portfolio-is-named-sections.md), [0165](./0165-motion-tokens.md),
  [0167](./0167-reduced-motion-means-nothing-moves.md)

## Context

0200's section links are anchors. A click jumped at once, and the label it jumped to ended under
the sticky row: the marker's comment assumed a `scroll-padding-top` that no stylesheet set. A long
portfolio also had no way back to the head short of scrolling it.

The click-through first used the browser's smooth scroll. Review asked for something slower and
more deliberate, and the browser's duration can't be set.

## Decision

**A section link scrolls the page on a paced curve and stops with its label 12px under the row.
Once the row has stuck, *Top* at its right end returns to the head.**

- **The scroll is the page script's,** the one that already marks the section in view. Three
  tokens in `tokens.css`:

  | Token | Value |
  | --- | --- |
  | `--motion-travel-min` | `800ms` |
  | `--motion-travel-max` | `1300ms` |
  | `--motion-travel-ease` | `cubic-bezier(0.45, 0, 0.15, 1)` |

  The duration grows with the square root of the distance and reaches the maximum at 5000px, so a
  long jump doesn't drag. The curve eases in and out (0165's rule for movement settling into place)
  and spends more of its time arriving. No overshoot.
- **A wheel, touch, key or pointer press stops the scroll where it is.**
- **The URL takes the section's hash,** pushed, so Back returns. *Top* pushes the bare path.
- **The clicked link is marked at once** and stays marked until the scroll ends, so the marker
  doesn't pass through each section in between.
- **Each label has `scroll-margin-top`,** so an anchor followed without script also lands below
  the row.
- **Top** is ink, like the links beside it, and sits outside the part of the row that scrolls
  sideways. Its space is held when it's hidden, so the links never shift. It fades in on
  `--motion-fade` once the row has stuck, and is inert until then.
- **Under reduced motion** the travel tokens are `0ms`, and every jump is instant (0167).
- **With one section there is no row** (0200), and nothing replaces Top.

## Alternatives

- **The browser's smooth scroll** (`scroll-behavior: smooth`). Needs no script, but its speed is
  the browser's, roughly 300–600 ms, and review found it abrupt.
- **A longer travel** (1100–1800 ms, *Slower* in the click-through). Felt like waiting.
- **A floating round button.** Sits on top of grid and gallery tiles on a phone, which are the work,
  and needs its own layer clear of the browser's toolbar. The row already follows the reader.
- **A *Back to top* link at the end of a single-section page.** Drawn in the click-through and
  left out: one list needs no navigation.

## Consequences

- `portfolioSectionLinks.ts` owns the clicks as well as the marker, on the site and in Preview's
  frame (0188). `PortfolioPage`'s own `scrollIntoView` goes.
- The row is a sticky `nav` holding a sideways-scrolling list and Top. The marker keeps the current
  link in view by scrolling the list, not the nav.
- 0165's table gains the three travel tokens.
