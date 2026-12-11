# 0225 — The support access notice names Disconnect automation, not turning Auto-publish off

- **Status** — Accepted
- **Date** — 2026-10-24
- **Argued in** — no study — found in review of stage 3
- **Supersedes** — the last paragraph of [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)'s
  notice with **Support access** off

## Context

0219's notice ends, while **Support access** is off:

> Anything already on keeps running. To stop PermaPress publishing for you, turn off Auto-publish.
> That removes its key from your account.

In the app, turning one Auto-publish off pauses that feed and keeps the key: the server still
holds the session key and the PublishAuthorization stays live. Only **Disconnect automation**,
on an Auto-publish page, revokes both in the owner's wallet and then turns off every Auto-publish
for the wallet. An owner who followed the notice would pause a feed and believe the key was gone,
which is the one guarantee 0219 says the copy must state exactly.

## Decision

**The notice names the control that removes the key.** With **Support access** off, its last
paragraph reads:

> Anything already on keeps running. To stop PermaPress publishing for you, use **Disconnect
> automation** on any Auto-publish page. That removes PermaPress’s key from your account and turns
> off every Auto-publish.

The rest of 0219's notice, and 0224's first-release wording, are unchanged.

## Alternatives

- **Keep 0219's sentence and make turning a feed off revoke the key.** Refused: one feed off would
  stop every feed, since the key is per wallet, and Pause is how an owner holds one feed.
- **Put Disconnect automation in Settings beside the notice.** Not refused, not done here: it would
  be a second place for one verb. Worth deciding with the Auto-publish edit-screen redesign.

## Consequences

- The sentence is true only while Disconnect stops on a failed wallet revoke, which stage 3 of
  "Plan: Support access to Auto-publish"
  ships alongside it.
- If **Disconnect automation** is renamed or moves, this notice changes with it.
