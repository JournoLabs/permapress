# 0078 — Imprint ships light

- **Status** — Accepted
- **Date** — 2026-09-03
- **Argued in** — study 16 §10
- **Supersedes** — —

## Context

Open question 5 treated dark mode as a live constraint on every contrast choice, while the tokens
were audited against `#FFFFFF` only. Study 06 already noted that a paper sidebar removed the
partial dark mode the dark rail gave for free. Keeping `.dark` in peripheral vision taxed work
that was not being asked to ship a second theme.

## Decision

The shipping app is **light**. Imprint is specified against paper. Dark is a future study, not a
constraint on app work.

A dark theme, when it happens, inverts the whole surface at once against a new contrast audit. It
is not a CSS filter, and it does not leak `dark:` utilities into screens that have no dark ground.

A public article honouring `prefers-color-scheme` remains a **public-tier** question (study 10's
clock). Closing dark as a constraint on the SPA does not close that.

## Alternatives

Keep hedging in every study — refused; it produces no dark theme and slows the light one.
Ship an un-audited invert — refused; `--seal` at 4.83:1 on white is roughly 3.5:1 on a dark ground.

## Consequences

- Designers stop drawing dark candidates “just in case.”
- Inert `dark:` utilities may be removed as they are touched; they are not a backlog to honour.
- A dedicated dark study is still allowed later. It starts from a new audit, not from this file.
