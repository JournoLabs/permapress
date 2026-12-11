# 0297 — Sign-in says it is a Seed account, before the code arrives

- **Status** — Proposed
- **Date** — 2026-11-10
- **Argued in** — no study — decided in review (author reports)
- **Supersedes** — the top-bar label *Connect* ([0092](./0092-connect-is-chrome-not-press.md) keeps its
  styling); the modal titles *Seed Protocol*, *Sign in* and *Sign in to publish*
  ([0195](./0195-publish-signed-out-opens-sign-in.md)). Answers the first item of open question 33.
- **Extends** — [0195](./0195-publish-signed-out-opens-sign-in.md)

## Context

Authors asked why their sign-in code comes from Seed Protocol and why the sign-in modal says Seed
Protocol when they are signing in to PermaPress. The thirdweb client ID is shared across Seed apps so
that one account signs in to all of them. The sender name on the code email is that client's
branding in the thirdweb dashboard, so PermaPress code cannot change it. The modal's title is ours,
but in `compact` size thirdweb gives the modal no room for a sentence of our own.

The top-bar pill also said *Connect* while Start, Publish and Support said *Sign in*: two words for
one act.

No other Seed app is live yet.

## Decision

**Every sign-in names Seed, and the explanation sits beside the control, not inside thirdweb's modal.**

| Where | Becomes |
| --- | --- |
| Top-bar pill, signed out | *Sign in with Seed*; *Sign in* under 640 px |
| Beside the pill, signed out | An ink ⓘ button, accessible name *Why Seed?*. Click opens a paper popover; no hover. |
| Popover | *PermaPress publishes through Seed Protocol, so you sign in with a Seed account, and a sign-in code sent by email comes from Seed Protocol. Other apps built on Seed will use the same account.* |
| Modal title, from the pill, Start and Support | *Sign in with Seed* |
| Modal title, from Publish | *Sign in with Seed to publish* |
| Start's *Sign in* row detail | Adds *It’s a Seed account, so a code sent by email comes from Seed Protocol.* |

`appMetadata` keeps naming Seed Protocol (0195). The ⓘ is chrome: ink on paper, never `--seal` or
`--press` (0092, [0100](./0100-focus-is-ink-not-seal.md)). Signed in, it is gone.

The popover says *will*: no other Seed app is live, so it does not say the account works anywhere
else today (principle 3). It says nothing about who holds the key; custody is still open under
question 33.

## Alternatives

- **Brand the modal PermaPress.** Rejected: the email would still come from Seed Protocol, and the
  mismatch would arrive with the code, when the author can no longer read why.
- **A separate thirdweb client for PermaPress.** Rejected: it ends the shared Seed sign-in that the
  shared client exists for.
- **A hover tooltip.** Rejected, as in [0130](./0130-covered-still-names-the-dollars.md): touch has
  no hover, and the pill is on every screen.
- **Keep *Connect*, add *with Seed*.** Rejected: *Connect* names the wallet machinery, and every
  other entry point already says *Sign in*.

## Consequences

- `ImprintConnectButton` renders the pill label and the ⓘ popover; `useImprintSignIn` defaults its
  title to *Sign in with Seed*.
- The signed-out pill is about twice as wide. Under 640 px it drops *with Seed* and keeps the ⓘ.
- When a second Seed app ships, the popover's last sentence changes to the present tense.
