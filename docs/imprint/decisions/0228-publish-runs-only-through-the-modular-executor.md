# 0228 — Publish runs only through the modular executor

- **Status** — Accepted
- **Date** — 2026-10-26
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Both `initPublish` calls in `packages/app/src/main.tsx` set `useModularExecutor: true`. In Seed
0.7.11, `ensureSmartWalletThenPublish` returns from the modular branch with `started`,
`already_publishing` or `managed_not_ready`; it returns `needs_deploy` only on the non-modular
branch. So the app's deploy path never runs:

- `DeployModal`, mounted by `PostEditPage`, `PublicationEditPage`, `IdentityPage`,
  `PortfolioEditPage` and `FeedMapPage`, and the `needs_deploy` handling in `usePublishHandler`
  (`pendingPublishItem`, `handleDeploySuccess`).
- `finishFeedMapRecordPublishAfterDeploy` in `startFeedMapRecordPublish.ts`.
- The gasless ManagedAccount deploy API: `deployManagedAccountApi.ts` posts to
  `/api/deploy-managed-account`, which nothing serves in this repo or permapress-api. Its base URL,
  `VITE_DEPLOY_MANAGED_ACCOUNT_API_BASE_URL`, is set in no env file, no workflow and not in the
  Vercel project.
- `AppStateKey.ManagedAccountRecord` is written only by `DeployModal` and the gasless branch of
  `deployManagedAccountForPublish`. `useWalletAccountAddresses` reads it and
  `WalletAccountDetails` draws rows from it; the one that renders is *Managed account (gasless):
  Not recorded*, shown to every user with a smart account.

## Decision

**Publish runs only through the modular executor.** The non-modular path is not supported, and the
app carries no code for it.

Removed:

- `DeployModal` and every mount of it; the `needs_deploy` branch, `pendingPublishItem` and
  `handleDeploySuccess` in `usePublishHandler`.
- `finishFeedMapRecordPublishAfterDeploy` and the feed map's deploy handling.
- `deployManagedAccountApi.ts`, the gasless branch of `deployManagedAccountForPublish`, and
  `VITE_DEPLOY_MANAGED_ACCOUNT_API_BASE_URL` (`constants.ts`, `vite-env.d.ts`, `publishDebugLog`,
  the twin config and `test:chain-profile`).
- `AppStateKey.ManagedAccountRecord`, `walletAccountAddressUtils.ts`, and the managed-account rows
  in wallet details.

`deployManagedAccountForPublish`'s factory path stays: `initPublish` calls it as
`deployManagedAccount`.

## Alternatives

- **Keep the deploy path in case a build turns the modular executor off.** Refused: no build does,
  and a path that never runs isn't tested. If one ever did, the first publish from an undeployed
  account would return `needs_deploy` and nothing would happen on screen; turning the executor
  off would need its own record.

Nothing else was on the table.

## Consequences

- `useModularExecutor: true` is fixed, not a setting. Turning it off without restoring a deploy
  path leaves an undeployed account unable to publish.
- Wallet details lose the *Managed account (gasless)* rows, including the *Not recorded* row every
  smart-account user sees today.
