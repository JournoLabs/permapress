# 0240 — Status has its own green and red

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — decided by Keith after seeing 0233 on screen
- **Supersedes** — [0233](./0233-a-status-dot-is-ink.md); for status indicators only, principle
  12's "no success-green state language" and principle 10's rule that red means no copy exists
  anywhere else
- **Extends** — [0092](./0092-connect-is-chrome-not-press.md)

## Context

0233 drew every status dot and status icon in ink, so the words beside them carried the state
alone. On screen the chrome read as drab, and a failed sync looked the same as a finished one until
you read the label. Before 0233 the same places used `--pub-1` (a publication accent), Tailwind's
green-600 and red-600, and `--danger`: three palettes, none of them meant for status.

## Decision

**Status indicators have two tokens of their own: `--ok` `#2e7d32` and `--fail` `#c5221f`.**
Both are outside the seal and press bands (hues 123 and 1) and pass 5:1 on paper.

| place | ok | fail | other states |
| --- | --- | --- | --- |
| Connected wallet pill dot | `--ok` | — | — |
| Arweave gateway dot (nav) | reachable: `--ok` | unreachable: `--fail` | checking: `--ink-3`, pulsing |
| EAS sync icon (Activity) | done: `--ok` | failed: `--fail` | syncing: ink; warning: `--ink-3` |
| Publish status icon (Activity, Runs) | sealed: `--ok` | failed: `--fail` | publishing: ink; stopped: `--ink-2` |
| Editor link bubble, remove link | — | `--fail` | — |

Thirdweb's `success` colour is `--ok`.

The scope is these indicators. Principle 12 still holds everywhere else: no publish green on
buttons, no warning yellow, no link colour, and the page's verb is `--press`. Principle 10 still
holds for destructive actions: *Delete draft* keeps `--danger`, and `--fail` never fills a button.
The label and the accessible name still carry each state, so colour is never the only marker.

## Alternatives

- **Restore the old values** (`--pub-1`, green-600, red-600, `--danger`). Refused: `--pub-1` on
  chrome reads as a title's colour, and Tailwind palette classes are what `test:imprint-drift`
  keeps out.
- **Keep 0233.** Refused by Keith: it is too drab to scan.

## Consequences

- `--ok` and `--fail` are in `styles/tokens.css`, `TOKEN_HEX` and the Tailwind theme
  (`bg-ok`, `text-fail`).
- Principle 12 names the exception and cites this record.
- The Connect handoff's status-dot line points here.
