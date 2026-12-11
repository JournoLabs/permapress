# 0092 — Connect is chrome, not a `--press` verb

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (0088’s Connect example vs study 06 chrome)
- **Supersedes** — the “Connect” item in [0088](./0088-authoring-app-is-a-tool.md)’s primary-actions list

## Context

[0088](./0088-authoring-app-is-a-tool.md) allowed `--press` on primary actions in the tool and listed
Connect next to the commit of a pipeline, New post, and the weighted empty-state action. Connect lives
in the top bar. It is on every screen. A page that already has a `--press` verb — Publish, Bring one
in, Create publication — then has two fuchsia pills, and the colour stops naming the page’s action.

Study 06 already drew the wallet control as paper / `--line` / ink. 0088’s parenthetical overrode that
without arguing why session chrome should take the product hue.

## Decision

**A screen carries at most one `--press` fill.** That fill is the page’s verb. Persistent chrome is
never that fill.

Disconnected Connect is the quiet outline pill: paper, `--line`, ink, 700. Connected stays the quieter
sibling it already is (paper, `--line`, ink-2, status dot). The Thirdweb modal may still use `--press`
for the action inside the modal — that screen has one verb.

## Alternatives

- **Keep Connect as `--press` and demote every page verb while disconnected.** Rejected: the empty
  list and the publish head are the work. Session is the frame.
- **Hide Connect until the page has no primary.** Rejected: you have to be able to connect from any
  screen.
- **Ink fill (black pill) for Connect.** Rejected: a filled chrome control still competes with the
  page verb; study 06 already chose hairline.

## Consequences

- Principle 12 gains the one-fill rule.
- `ImprintConnectButton` and `.imprint-connect` lose the `--press` disconnected treatment.
- 0088 still stands for tool colour. Only the Connect example is withdrawn.
