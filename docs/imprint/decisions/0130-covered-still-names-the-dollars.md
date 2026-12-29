# 0130 — Covered still names the dollars

- **Status** — Accepted; the sentences naming a community wallet superseded by [0353](./0353-covered-does-not-say-who-pays.md)
- **Date** — 2026-09-25
- **Argued in** — study 22 §11
- **Supersedes** — [0129](./0129-estimate-is-a-fact-beside-publish.md)’s clause that a $0.00 you-pay omits the fact, and the panel’s omission of a covered leg’s dollars
- **Extends** — [0129](./0129-estimate-is-a-fact-beside-publish.md)

## Context

0129 hid the estimate when they pay nothing, and named a covered leg Covered
without its dollars. That kept the headline honest — what they pay, not
`totalUsd` — and refused Free as a claim about the medium. It also made a
sponsored publish look like a publish with no cost. The quote still exists.
A community wallet is paying it. Silence is the opposite of the transparency
the number was for, and it teaches the wrong lesson for a later Donate.

## Decision

**When they pay nothing because a community wallet is paying, the fact is
Covered. The panel always names the dollars.**

- The slot stays what they pay. If that is more than zero, `$0.08`. If it is
  zero because at least one leg is covered and the network total is above
  zero, **Covered** — same 12.5px, `--ink-3`, no pill, no green, no seal.
  `$0.00` with nobody covering still omits. First load and a failed quote
  with no last number still omit.
- The dollars are still the control. Covered is the same control. Click
  opens the paper panel. Not hover-only. Not a second tooltip.
- A covered row keeps its dollars and adds Covered in `--ink-3`. Do not
  replace the price with the word. Do not strike the price. The cost was
  paid; it did not vanish.
- Fully covered heading: **Covered**. Foot: *A community wallet is paying
  this snapshot. About $0.12 at today's markets.* Partial: heading remains
  what they pay; foot names which leg the wallet is paying.
- Confirm that already exists: *A community wallet covers these.* /
  *A community wallet covers this snapshot.* Inspector: *This run · Covered*.
- **Free**, **Sponsored**, **Paymaster**, a strikethrough in the slot, a
  hover 0x, a balance we cannot observe, and a Donate we cannot perform
  are refused. Balance and Donate, when they ship, live in this panel.

## Alternatives

- **`~~$0.12~~ Free` and a hover about the paymaster.** Refused. A line
  through the price says the cost went away. Free is a claim about the
  medium. Hover hides the sentence from keyboard and touch. A hex is
  protocol.
- **Keep omitting.** Refused for this state. An empty slot cannot say a
  shared wallet is paying.
- **Print `totalUsd` in the slot.** Refused; 0129’s headline law stands
  when they pay something.

## Consequences

- Principle 68. 0129’s placement, stillness, Hide, freeze, and no-forecast
  rules stand.
- `shouldShowPublishCost` is true for a covered you-pay of zero.
- Do not draw Donate or a wallet balance until both are legal under
  principles 14 and 15. That is a later study of this panel, not a new slot.
