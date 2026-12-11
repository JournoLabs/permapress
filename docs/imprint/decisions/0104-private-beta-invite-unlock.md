# 0104 — Private beta is an invite unlock before the authoring shell

- **Status** — Accepted
- **Date** — 2026-09-14
- **Argued in** — no study — decided in review (private beta cohort control)
- **Supersedes** — the *Open PermaPress* masthead/footer destination of [0095](./0095-public-masthead.md) **for the private beta period only**; does not supersede [0079](./0079-empty-posts-list.md) or the post-open logged-out model in [0095](./0095-public-masthead.md)

## Context

The authoring app was reachable by anyone who knew `app.permapress.xyz`. Disconnected empty
states still offer local drafts ([0079](./0079-empty-posts-list.md)). For a private beta that is
the wrong surface: strangers hit half-ready flows, form a bad impression, and never become the
forgiving cohort that reports bugs.

A wallet allowlist alone does not stop that — the shell is visible before connect. A permanent
Connect wall would fight 0079 and 0095 once the product opens.

## Decision

**While the product is private beta, the web authoring SPA is locked behind a one-time invite
code** issued by ops and validated by the API. Cold visitors see only an unlock screen (wordmark,
short fact, code field, link to Apply). Seed and the tool shell do not mount until unlock.

**Marketing and public host chrome send strangers to Apply, not into the app.** The quiet masthead
and footer control is *Apply for the beta* for this period. Directory and reading routes stay
open.

**Desktop is not gated in this pass.** The kill switch is `VITE_BETA_GATE_ENABLED`.

**This is ops scaffolding.** When the beta opens, turn the gate off and restore the logged-out
empty-list + Connect-in-chrome model from 0079 / 0095. Do not treat the unlock screen as the
permanent front door.

## Alternatives

Wallet-only gate after connect — refused for v1; tourists still poke the shell.
Shared site password / HTTP basic — refused; leaks and feels like staging.
Permanent Connect wall — refused; fights the local-draft tool model.

## Consequences

- SPA: gate layout above SeedGate; Bearer token in localStorage; `/api/beta` same-origin proxy.
- API: unique hashed codes, redeem + status — see "Handoff: private beta invite codes (permapress-api)".
- 0095’s *Open PermaPress* label returns when the gate is retired.
