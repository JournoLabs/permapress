# 0167 — Under reduced motion, nothing moves

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — study 23 §01, §06 (M6)
- **Supersedes** — —
- **Extends** — [0165](./0165-motion-tokens.md); generalises the per-component clauses in
  [0153](./0153-runs-show-state.md) (spinner) and [0159](./0159-a-toast-reports-what-you-just-did.md)
  (draining rule) without changing them

## Context

Reduced motion was handled one component at a time. 0153 said the run spinner is static; 0159
said the Undo rule is. Study 23 §01 found the rest uneven: some spinners used `motion-safe:`,
most didn't, and the Arweave status pulse had no guard at all. Each new animation was another
chance to forget.

## Decision

**When the author asks the system for reduced motion, nothing moves.**

- Every duration token is `0ms`, so anything built on the tokens (0165) is instant: layout
  changes happen in place, and rows arriving simply appear (0166).
- Spinners, pulses and the Undo rule are static. This is one global rule, not a guard in each
  component.
- A pure opacity change of 150 ms or less may stay, because it moves nothing. Nothing currently
  uses this.

## Alternatives

- **Slow everything down instead.** Refused. Reduced motion asks for less movement, not slower
  movement.
- **Keep the per-component guards.** That is what drifted.

## Consequences

- `@permapress/imprint/styles.css` zeroes the duration tokens and turns the arrival animations
  off under `prefers-reduced-motion: reduce`.
- `packages/app/src/index.css` stops `animate-spin` and `animate-pulse` everywhere under the same
  query. The `motion-safe:` and `motion-reduce:` guards already in components are now redundant
  and can go when those files are touched.
- Not yet covered: the sheet's slide and the dialogs' zoom come from `tw-animate-css` and still
  move. They are part of [open question 25](../open-questions.md).
