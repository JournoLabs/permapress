# 0233 — A status dot is ink. Its words carry the state

- **Status** — Superseded by [0240](./0240-status-has-its-own-green-and-red.md)
- **Date** — 2026-10-27
- **Argued in** — no study — code audit (G09-08, G14-08)
- **Supersedes** — the `--pub-1` status dot in
  "Connect button styling stays in PermaPress" (a handoff, not a record)
- **Extends** — [0092](./0092-connect-is-chrome-not-press.md)

## Context

Two dots in the app's chrome drew connectivity in colour. The connected wallet pill's dot was
`--pub-1`, and the nav's Arweave gateway dot was `--pub-1` when the gateway answered and `--danger`
when it didn't. Thirdweb's theme used `--pub-1` as its `success` colour too.

`--pub-1` is a publication accent ([0040](./0040-pub-1-0d7e57.md)), and it is green. A green dot for
"working" next to a red dot for "not working" is the success-green state language principle 12 rules
out. Red there also breaks principle 10: an unreachable gateway is not a copy that exists nowhere
else. 0092 kept a status dot on the connected pill but named no colour; the Connect handoff named
`--pub-1` without arguing for it.

## Decision

**A status dot is ink. It says that something is there; the words next to it say what.**

| dot | state | drawn |
| --- | --- | --- |
| Connected wallet pill | connected | 6px `--ink` disc |
| Arweave gateway (nav) | reachable | 6px `--ink` disc |
| | checking | 6px `--ink-3` disc, pulsing (still under reduced motion, 0167) |
| | unreachable | 6px ring, 1px `--ink-3`, no fill |

The label and the accessible name carry the state: *Arweave · HTTP* when the gateway answers,
*Arweave* when it doesn't, and the tooltip's sentence either way. Thirdweb's `success` colour is
`--ink`.

## Alternatives

- **Keep `--pub-1` for the connected pill only.** Rejected: one green dot is still a success colour,
  and a publication accent on chrome reads as a title.
- **`--seal` for a working connection.** Rejected: blue means there is a record you can check
  (principle 08). A connection is not a record.
- **No dot.** Not taken. 0092 keeps the dot on the connected pill, and on a phone the pill collapses
  to it.

## Consequences

- `ImprintConnectButton`'s dot and Thirdweb theme, and `ArweaveStatusNavItem`'s three states, change
  colour. No copy changes.
- The Connect handoff's `--pub-1` dot line points here.
