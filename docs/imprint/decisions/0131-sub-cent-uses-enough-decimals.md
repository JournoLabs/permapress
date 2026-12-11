# 0131 — A sub-cent quote uses enough decimals to be seen

- **Status** — Accepted
- **Date** — 2026-09-25
- **Argued in** — no study — decided in review
- **Supersedes** — [0129](./0129-estimate-is-a-fact-beside-publish.md)’s clause that the fact is always two decimals
- **Extends** — [0129](./0129-estimate-is-a-fact-beside-publish.md), [0130](./0130-covered-still-names-the-dollars.md)

## Context

0129 printed two decimals. On a cheap L2 a real quote (gas × price) rounds to
`$0.00` and the slot omitted, which reads as “no cost” the same way a failed
quote does. The Seed estimator also stores cents on each leg, so the host
must recover the amount from unit × market price. The observed first-publish
record on Optimism Sepolia was about `$0.0015`.

## Decision

**Two decimals when the amount is `$0.01` or more. Below a cent, use the
fewest extra fractional digits that make a non-zero amount visible, up to
six.**

- `$0.12` stays `$0.12`. `$0.00149` is `$0.001`. `$0.0004` is `$0.0004`.
- A visible sub-cent you-pay is a fact, not Covered and not an omit.
- `$0.00` after six decimals, first load, and a failed quote with no last
  number still omit. 0130’s Covered rule is unchanged.
- Do not pad every quote to four decimals. Extra digits exist only so the
  cost can be read.

## Alternatives

- **Always four decimals.** Refused. A twelve-cent publish does not need
  `$0.1200`.
- **Keep omitting below a cent.** Refused. The quote exists; silence teaches
  the wrong lesson on a testnet or a tiny snapshot.
- **Print the Seed `usd` cents field.** Refused; that field is already
  rounded to two decimals.

## Consequences

- Principle 68. `formatPublishCostUsd` and `shouldShowPublishCost` use the
  reconstructed amount, not the stored cents.
- Tabular reserved width may grow when extra digits appear. Stillness still
  applies: keep the last string while stale.
