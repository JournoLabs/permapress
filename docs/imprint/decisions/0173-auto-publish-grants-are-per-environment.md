# 0173 — Staging and production Auto-publish grants live side by side on one account

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review; answers the open consequence in
  [0172](./0172-main-is-production.md)
- **Supersedes** — —

## Context

0172 puts staging and production on the same chain, OP Sepolia. The API keeps one
`PublishAutomationGrant` per wallet per chain. A comment beside that rule says it exists because
"the session key and publishAuthorization are on-chain". If that meant the chain held only one,
enrolling from staging would switch off a production user's Auto-publish.

We read the enrollment path at seed-protocol-sdk `4f21769` and permapress-api `48db825`. Turning
Auto-publish on calls `enrollPublishAutomation` (`@seedprotocol/publish`), which:

1. **Ensures the executor module is installed.** The executor is pinned by the account's router.
   If the configured `modularAccountModuleContract` differs, enrollment throws
   `EXECUTOR_MODULE_NOT_INSTALLED`. It never replaces the pinned executor.
2. **Adds a session key** with Thirdweb `addSessionKey` for that key's address. This adds a signer;
   other session keys are untouched.
3. **Attests a PublishAuthorization** on EAS, recipient = that session key. Each enrollment is its
   own attestation. The SDK looks one up by its uid (`assessPublishAuthorizationLive`) or by session
   key (`assertStorageBoundToIdentity`). Nothing picks "the latest one for this account".

Revoking removes only its own session key and its own attestation.

## Decision

**Auto-publish needs no handling across environments.** One account can hold a staging grant and a
production grant at once, because each has its own session key and its own attestation. The
one-grant rule is a constraint in each environment's own database, and 0172 gives each environment
its own.

The rule that matters: **a staging feed never publishes into a production publication.** Both
environments write real attestations to the same chain. Two pipelines for the same feed and
publication would publish every item twice, and the production site would show both.

## Alternatives

- **A separate chain for staging, to isolate grants.** Unnecessary for grants. Still deferred by
  0172, for the reasons given there.
- **Keep one grant per wallet across both environments.** Rejected: there is nothing on-chain to
  coordinate, and it would make the two environments share a database row.

## Consequences

- 0172's open Auto-publish consequence is answered: no conflict.
- Staging should get its own Thirdweb client ID. In-app wallets are scoped to it, so internal users
  get separate staging accounts, and staging publications are separate seeds. That makes the
  double-publish case hard to hit by accident. It is recommended here, not required.
- The comment on `PublishAutomationGrant` in permapress-api reads as if the chain were the limit.
  It should say the API stores one key per wallet per chain.
- This holds only while the executor is pinned per account and session keys are additive. If the
  SDK ever replaces the executor or keeps a single automation slot, revisit this record.
