# 0195 — Publish while signed out opens sign-in

- **Status** — Accepted
- **Date** — 2026-10-13
- **Argued in** — no study — click-through `prototype/permapress-imprint-onboarding-app.html`
- **Supersedes** — the *Connect a wallet to publish.* error as the response to Publish without an account
- **Extends** — [0092](./0092-connect-is-chrome-not-press.md)

## Context

Local drafts are owned before an account is connected, so a signed-out author sees Publish. Pressing
it failed with *Connect a wallet to publish.*, which names a thing the author does not have and
offers nothing to do (principle 13).

## Decision

**Publish without an account opens the sign-in modal**, titled *Sign in to publish*. Once signed in,
the author presses Publish again; signing in is not consent to a permanent act. The modal may use
`--press` for its one action (0092).

The connect modal keeps its shared `appMetadata` (Seed Protocol), because the thirdweb client is
shared across Seed apps. Whether a PermaPress sign-in should say *Seed Protocol* is open; see
[open question](../open-questions.md).

## Consequences

- `useImprintSignIn()` beside `ImprintConnectButton` shares its client, wallets, chain and theme, and
  runs the same post-connect steps (clear the disconnect flag, resume billing). Seed sync stays in the
  button’s connection effect.
- Start’s *Sign in* row uses the same hook.
