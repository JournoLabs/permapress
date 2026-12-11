# 0172 — `main` is what production runs. Work lands on `staging`; a tested commit is promoted by fast-forward

- **Status** — Accepted; the GitHub-enforcement clauses (*the promote workflow, through a GitHub App token*, *a ruleset blocks everyone else and blocks force-pushes*, *a `promote` workflow in each deployable repo*, and step 3's required reviewer) are **superseded by [0187](./0187-promote-runs-off-github.md)** (`scripts/promote` on our machine; hooks and a webhook guard `main`). Branches, eligibility, gates, deploy-then-fast-forward, hotfixes and rollback stand.
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review
- **Supersedes** — the `main` clauses of [0171](./0171-a-deploy-waits-for-what-it-needs.md):
  *any repo may merge to `main` at any time*, *`main` may be ahead of production*, and the
  *keep the gate at merge time* alternative. 0171's gates, provenance check, capabilities and
  parking stand.

## Context

0171 let anyone merge to `main` and parked production deploys until their requirements were
live. So `main` could run ahead of production. We want the opposite: **`main` always matches what
production runs**, and internal users test on staging before anything is promoted.

There's no staging environment yet. `permapress` has a `staging` branch, but it holds only back-merges
from `main` (seven merge commits, no changes of its own; its tree equals `main` at `3d89961`).
`permapress-api` has no `staging` branch. Production is OP Sepolia, and there are no real users.

Two ways to have a staging step were on the table: promote a commit from `main` to production, or
develop on `staging` and promote into `main`. Only the second keeps `main` equal to production.

## Decision

**In `permapress` and `permapress-api`, `staging` is the branch work merges into, and it deploys to
staging. Production is a promotion: one exact commit from `staging`, approved, deployed, and only
then fast-forwarded onto `main`. Nobody pushes `main` by hand.**

### Branches

| branch | role | who moves it |
| --- | --- | --- |
| `staging` | Integration. Feature branches merge here. Every push deploys to staging. | Developers |
| `main` | The commit production runs. Moves only forward, only to a commit already on `staging` (or a hotfix, below). | The promote workflow, through a GitHub App token. A ruleset blocks everyone else and blocks force-pushes. |
| `hotfix/*` | Branched from `main` when `staging` holds work that can't ship yet. | Developers |

`main` is always an ancestor of `staging`. CI on `staging` fails when it isn't, because promotion
would then be impossible.

### Staging deploys

- Trigger: a push to `staging` that passes CI. A `hotfix/*` branch can also deploy to staging by
  dispatch.
- Gates are 0171's, pointed at staging:
  - **Seed:** a version built and signed by `JournoLabs/seed-protocol-sdk`'s `release.yml`, **from
    any SDK branch**. Internal users can test against unmerged SDK work.
  - **Runtime:** capabilities from the staging API's `/health`.
- An unmet gate parks, as in 0171. Staging deploys from the other repo trigger a re-check, with the
  15-minute schedule as the backstop.

### Promotion to production

A `promote` workflow in each deployable repo, started by hand with a commit (default: the head of
`staging`):

1. **Eligible.** The commit is on `staging`, `main` is its ancestor, CI passed on it, and it is
   deployed to staging successfully (GitHub Deployments, environment `staging`).
2. **Gates.** 0171's production gates: every Seed version's verified commit is on SDK `main`, and
   `deploy-requires.json` is met by the production API's `/health`. If they aren't met, the run
   ends parked. The re-check starts a new run, so the approval prompt appears only once the deploy
   can happen.
3. **Approval.** The deploy job uses the GitHub environment `production`, with a required
   reviewer.
4. **Deploy.** Web and site: `vercel deploy --prebuilt --prod`, built from that commit with
   production values. API: the image already on staging, pulled by commit, then migrate, swap and
   check health. If health fails, it goes back to the previous image automatically, and `main`
   doesn't move.
5. **Fast-forward.** `git push origin <sha>:refs/heads/main`, without force. Then it sends
   `upstream-deployed` (production) to the other repo.

`main` moves only after production is running the commit. A parked or failed promotion leaves
`main` where it was.

### Hotfixes and rollback

- **Hotfix.** Branch `hotfix/x` from `main`, deploy it to staging by dispatch, and promote it. It
  descends from `main`, so the fast-forward works. Then merge `main` into `staging`. That
  back-merge is the only merge ever made into `staging` from `main`.
- **Rollback.** A failed deploy rolls back by itself, before `main` moves. A bad release found later
  is fixed by a revert on `staging` (or a hotfix) and promoted. `main` never moves backwards.

### Environments

| | staging | production |
| --- | --- | --- |
| Chain | OP Sepolia | OP Sepolia |
| Web, site | Vercel staging environment, own domains | as today |
| API | Its own Vultr box, Postgres, Redis, env files; Stripe test keys | as today |
| API image | Built by CI from the commit, pushed to GHCR | **The same image**, promoted |
| SPA build | Built with staging `VITE_*` values | Rebuilt from the same commit with production values. `VITE_*` values may only be addresses and keys, never behaviour. |
| Caches | Their own | Their own. Never shared across environments. |

### The SDK

No change. It has no deploy, and 0171's rules apply as written: SDK `main` is integration, and
production accepts only Seed commits on SDK `main`. Staging is the one place that accepts SDK
branch builds.

## Alternatives

- **Promote a commit from `main` to production** (`main` = integration). Simpler: no second
  branch and no back-merges. Rejected because `main` would then be ahead of production whenever
  something is waiting for promotion.
- **Merge `staging` into `main`.** Rejected: a merge commit is a commit nobody tested, and `main`
  would collect merge commits that `staging` lacks.
- **Let developers fast-forward `main` themselves.** Rejected: `main` would move before the deploy
  succeeds, or without it.
- **Redeploy the previous commit to roll back.** Rejected outside the automatic rollback: `main`
  would point at a commit production isn't running.
- **A separate chain for staging.** Deferred. OP Sepolia is a testnet, and splitting later only
  needs a chain profile and a distinct chain id (0156).

## Consequences

- **Cutover**, once per repo:
  - `permapress`: `staging` has no changes of its own, so it is reset to `main` (a force-push to
    `origin/staging`, once).
  - `permapress-api`: `staging` is created from `main`.
  - Then the `main` ruleset goes on.
- **The local workflow changes.** Feature branches and worktrees merge into `staging`, not `main`.
  `AGENTS.md` in both repos says so at cutover. Rules that name `main` as the base branch (local
  git habits, agent instructions) need the same change.
- **One chain, two environments.** Everything internal users publish on staging is a real
  attestation on OP Sepolia. The production site shows it too.
- **Auto-publish needs checking before internal users turn it on in staging.** The API keeps
  *one grant per wallet per chain* because the session key and `publishAuthorization` are on-chain.
  With both environments on OP Sepolia, a wallet that enrolls from staging and from production
  has two grants for the same account. Find out whether the second enrollment replaces the first
  on-chain. If it does, staging can switch off a production user's Auto-publish.
- **A second Vultr box** and its secrets, an `infra.json`/Boundary entry, and a staging API
  hostname that the staging SPA, site and proxy point at.
- **Vercel.** Git-triggered production deploys go off. Staging is a Vercel environment fed from
  `staging` (a custom environment, or a preview with a branch domain).
- **Desktop.** Release tags are cut only from commits on `main`.
- **0171's deploy section moves:** its production deploy is now step 4 of `promote`, and its
  "`main` may be ahead of production" consequence no longer holds.
