# 0187 — On GitHub Free, `promote` runs on our machine and `main` is guarded by hooks and a webhook

- **Status** — Accepted; the remote-detection clauses (*an org-level webhook sends `push` events to a receiver on our Cloudron host*, *the same receiver feeds the deploy dashboard*, and *the webhook receiver is ours to run*) are **superseded by [0190](./0190-main-is-watched-by-a-workflow.md)** (a `main-guard` workflow in each repo; Grafana reads GitHub directly). *Its check runs passed* is **superseded by [0360](./0360-a-failed-image-check-doesnt-hold-up-a-deploy.md)** for the `Reader image` job. `scripts/promote`, the hooks and credentials off GitHub stand.
- **Date** — 2026-10-10
- **Argued in** — no study — decided in review
- **Supersedes** — the GitHub-enforcement clauses of [0172](./0172-main-is-production.md): *the
  promote workflow, through a GitHub App token*, *a ruleset blocks everyone else and blocks
  force-pushes*, *a `promote` workflow in each deployable repo*, and step 3, *the deploy job uses
  the GitHub environment `production`, with a required reviewer*. 0172's branches, eligibility,
  gates, deploy-then-fast-forward order, hotfixes and rollback stand.

## Context

0172 leans on three GitHub features. JournoLabs is on GitHub Free, and none of the three work on
its private repositories:

| 0172 needs | Free, private repo | Cheapest plan that has it |
| --- | --- | --- |
| A ruleset on `main` (block force-push, restrict who updates) | No rulesets, no branch protection | Team |
| Environment secrets for production credentials | Not available | Team |
| A required reviewer on the `production` environment | Not available | Enterprise. Team has it for public repositories only |

Team is billed per member and the org can't go below five, so it is $20 a month and still lacks the
reviewer. The same walls recur across our other projects, so we'd rather own these pieces than rent
them.

Two more facts shape the answer. Repository secrets on Free are readable by any workflow on any
branch, so anyone with write access can run production credentials from a feature branch. And the
API already deploys from a laptop (`boundary update`, the API's deploy config), not from
Actions.

What Free does have, and this record uses: the Deployments API (Vercel already writes deployments
to these private repos), check runs, repository and organization webhooks, and `workflow_dispatch`.

## Decision

**Production credentials never live in GitHub. `promote` is a script we run, and running it is the
approval. `main` is guarded on our side: hooks refuse the push, and a self-hosted webhook receiver
alerts when anything moves `main` that `promote` didn't.**

### `promote` is `scripts/promote` in each deployable repo

Run on a machine that holds the production credentials (Vercel token, Boundary's `.env*`, the SSH
key). It does 0172's steps in 0172's order:

1. **Eligible.** The commit is on `origin/staging`, `origin/main` is its ancestor, its check runs
   passed, and it has a successful GitHub Deployment in environment `staging`. All read through
   the API; all available on Free.
2. **Gates.** 0171's production gates, unchanged. Unmet gates end the run without deploying.
3. **Approval.** Starting the script is the approval. It prints the commit, what changed since
   `main`, and the gate results, and asks for a typed `y`.
4. **Deploy.** Web and site: `vercel deploy --prebuilt --prod` from that commit, recording a
   GitHub Deployment in environment `production` with a success or failure status. API:
   `boundary update production vultr --var ref=<sha>`, which records that Deployment itself
   (`lifecycle.update.github_deployment` in the API's deploy config).
5. **Fast-forward.** `git push origin <sha>:refs/heads/main`, without force, only after a success
   status, then 0171's `upstream-deployed` to the other repo.

### `main` is guarded by us, not by GitHub

- **Refused locally.** A tracked `pre-push` hook (installed with `core.hooksPath`) rejects any
  update to `refs/heads/main` unless `scripts/promote` set `PROMOTE_SHA` to the commit being
  pushed. A Claude Code `PreToolUse` hook rejects `git push` commands that name `main`.
- **Detected remotely.** An org-level webhook sends `push` events to a receiver on our Cloudron
  host. For a push to `main` it alerts if the push was forced, if the new commit isn't on
  `staging`, or if no `production` Deployment with status success exists for that commit. It
  alerts; it never pushes back.
- **The same receiver feeds the deploy dashboard.** It also takes `workflow_run` and
  `deployment_status` events from every repo and writes them where Grafana reads them.

### Staging stays in Actions

Staging deploys stay in GitHub Actions (`ci/deploy-staging`), with staging credentials as
repository secrets. Leaking a staging credential costs a rotation, not production.

## Alternatives

- **GitHub Team, $20 a month.** Gives the ruleset and environment secrets, but not the required
  reviewer, and every other project hits the same walls. Rejected for now; nothing here prevents
  moving to it later, when the hooks become belt and braces.
- **`promote` as a `workflow_dispatch` workflow with repository secrets.** Keeps 0172's shape and
  makes dispatching the approval. Rejected: on Free those secrets are readable from any branch by
  anyone with write access.
- **Workflow on a self-hosted runner that holds the credentials.** Credentials stay off GitHub,
  but any branch can target the runner's label, and restricting runners to workflows is not on
  Free. Same exposure, plus a machine to run.
- **Self-hosted GitLab or Forgejo as the primary remote, GitHub as a mirror.** Protected branches
  are free there. Rejected for now: it reorganizes every project, and GitLab's pull mirroring and
  CI for GitHub repositories are paid. Forgejo stays the exit if GitHub starts charging for
  self-hosted runners.
- **Convention only.** No hooks and no webhook. Rejected: the realistic failure is an accidental
  push to `main` by us or an agent, and a hook stops that for free.

## Consequences

- **The webhook receiver is ours to run.** One small service on the Cloudron host: verify the
  webhook secret, check the three conditions, send an alert, write events for Grafana. If it's
  down, nothing is blocked; we just stop finding out.
- **Hooks only cover machines that install them.** Each clone runs the install once. A clone
  without them can still push `main`, and the webhook catches that after the fact.
- **Org admins on both repositories can still move `main`** from a clone without our hooks. The
  webhook makes that visible, and nothing else on Free can prevent it.
- **Every `boundary update` deploys one exact commit and records it.** Boundary resolves
  `vars.ref` once (`origin/staging` on staging, `origin/main` on production, or `--var ref=<sha>`),
  creates the GitHub Deployment, and passes the SHA to every step as `BOUNDARY_DEPLOY_SHA`. If the
  Deployment can't be created, nothing touches the server. So the API deploys a tested commit to
  production before `main` moves, as 0172 orders.
- **0172's "same image" for the API is the same commit, rebuilt.** Production's images are built
  locally from the promoted SHA and shipped over SSH, not pulled from staging. GHCR isn't needed,
  which also keeps us clear of its Free storage limit.
- **GitHub environments are names only.** `staging` and `production` exist as Deployment
  environments, with no secrets or protection rules. That works on Free.
- **0172's step 3 is gone, not moved.** No second person approves production. While one person
  promotes, that loses nothing; a second person promoting is the moment to revisit this record.
