# 0031 — `--destructive` takes a provisional, unaudited red

- **Status** — **Superseded by [0032](./0032-danger-b3261e.md)**
- **Argued in** — study 07 §04
- **Supersedes** — —

## Context

The shadcn token block needed a `--destructive` value in order to compile. Imprint had no red: six
studies had used `#C3372F` only as document chrome for a "doesn't work" heading, never as a product
colour, and it had never been audited against paper or against the publication accents.

## Decision

Ship a provisional value, marked as such in the token block, and defer the real choice.

## Why it was superseded

Not because the value was wrong — study 08 landed on the same hex — but because a provisional token is
a decision that has been *postponed while still shipping*, which is the worst of both. Study 06 §09
put it plainly: without a chosen value, **the one genuinely dangerous action in the product gets
styled by whatever shadcn's default happens to be.**

The replacement is [0032](./0032-danger-b3261e.md), which audits the value, names it `--danger` in
Imprint terms, and constrains where red is allowed to appear at all. That last part is what the
provisional token could never have carried.

## Kept because

It records that the value was unaudited between studies 07 and 08, which matters if anything built in
that window is still using it on trust.
