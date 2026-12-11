# 0190 — `main` is watched by a workflow, and the deploy dashboard reads GitHub directly

- **Status** — Accepted
- **Date** — 2026-10-11
- **Argued in** — no study — decided in review
- **Supersedes** — the remote-detection clauses of [0187](./0187-promote-runs-off-github.md):
  *an org-level webhook sends `push` events to a receiver on our Cloudron host*, *the same
  receiver feeds the deploy dashboard*, and the consequence *the webhook receiver is ours to run*.
  0187's `scripts/promote`, local hooks, credentials off GitHub and staging in Actions stand.

## Context

0187 had a self-hosted service do two jobs: alert when `main` moves without `scripts/promote`, and
store CI and deploy events for a Grafana dashboard. Specced as
the deploy watcher, it grew a GitHub App, a Postgres store, a reconcile
loop, an SMTP notifier and a Cloudron package: a service to build and run for what are, on
inspection, two small jobs that existing pieces already do.

- **The dashboard** is a common want, and Grafana has an official GitHub data source (free, OSS
  Grafana, GitHub App or read-only token) that queries workflow runs and deployments directly.
  Its one gap is that a deployment query returns no state. GitHub's GraphQL API returns each
  deployment's latest state in one query, and the Infinity data source can run it, and the rest.
- **The alert** has no off-the-shelf answer on Free (no rulesets, no branch protection on private
  repositories), but its checks are three API calls. GitHub Actions can run them on every push to
  `main`, with the workflow's own token, for about a minute of Actions time per push.

## Decision

**A workflow in each deployable repo checks every push to `main` and opens an issue for one that
breaks promote's rules. Grafana reads GitHub directly. There is no service, store or webhook.**

### The workflow: `.github/workflows/main-guard.yml` and `scripts/main-guard`

- **On every push to `main`** it checks that push: **forced**; **not tested** (the commit isn't on
  `staging` or a `hotfix/*` branch, by the compare API); **not deployed** (no `production`
  Deployment for the commit whose latest status is `success`, retried once after 30 s).
- **Every three hours, and when a branch is deleted,** it re-checks the last day of `main`'s pushes
  from the repository activity API, deletions included. These triggers run the workflow from
  `staging`, the default branch, so a push to `main` can't change or skip them. They catch a pushed
  commit that doesn't carry the workflow, an Actions outage, and deletion.
- **A push that breaks a rule opens one issue**, labelled `main-guard`, titled with its short SHA,
  naming the pusher, the compare link and each rule. One issue per commit, open or closed; a closed
  issue means someone looked. The repository variable `MAIN_GUARD_NOTIFY` (e.g. `@someone`) is
  mentioned in each. The run also fails, which emails the person whose push triggered it.
- **If GitHub can't be asked, the run fails.** Silence means checked and fine.
- It reads and opens issues; it never pushes, reverts or changes a branch. Permissions:
  `contents: read`, `deployments: read`, `issues: write`.

### The dashboard: Grafana and the Infinity data source, no store

- **[`ops/grafana/deploys.json`](../../../ops/grafana/deploys.json)**, imported into our Grafana.
  Every panel repeats per repo (`permapress`, `permapress-api`), and every query is one call to
  GitHub through **Infinity** (`yesoreyeram-infinity-datasource`) with a read-only token, shaped
  by a JSONata root selector:
  - **Promotion:** how far `staging` is ahead of `main` (GraphQL `ref.compare`, `aheadBy`).
    Promotions waiting.
  - **Environments:** the latest deployment per environment, its state, commit and age, linked to
    its log (GraphQL `deployments` with `latestStatus`). Promote and `boundary update` write
    `staging` and `production`; Vercel writes its own.
  - **CI:** `ci.yml` runs in the time range: conclusions, duration, latest runs.
  - **Main guard:** this record's issues. Empty is checked and fine.
- One data source, not two. Grafana's official GitHub data source covers runs but returns no
  deployment state, so Infinity is needed anyway, and it covers the rest.
- The JSON lives in this repo, so it's reviewed like code: change it in Grafana, export it, commit
  it. Queries hit GitHub live; there's no history beyond what GitHub keeps.

## Alternatives

- **The deploy watcher as specced** (GitHub App, receiver, Postgres, reconcile, Grafana on top).
  Rejected: a service to build, run and watch, for checks that fit in a workflow and a dashboard
  that one data source already draws. It stays the answer if we need history GitHub doesn't keep,
  or alerting that must not live in the repository it watches.
- **Apache DevLake.** The established open-source delivery-metrics tool; it collects GitHub Actions
  runs and deployments into its own MySQL and ships DORA dashboards in its own Grafana. Rejected for
  now: a second database and a second Grafana for a handful of repos, and its deployment model is
  built around DORA rather than our promote rules.
- **OpenTelemetry Collector's GitHub receiver.** Turns workflow runs into traces. Alpha, needs a
  trace store, and doesn't cover deployments.
- **GitHub Team ($20 a month) for rulesets.** Still rejected for 0187's reasons. If we move to it,
  rulesets prevent what this workflow detects, and the workflow becomes the backstop.
- **Grafana alerting on the GitHub data source** instead of a workflow. Polled and cached, and the
  rules (ancestry, a deployment per commit) don't fit a data-source query.

## Consequences

- **The guard lives in the repository it guards.** Someone who means to bypass it can push a
  commit that removes it; the scheduled run from `staging` still sees that push. 0187's realistic
  failure is an accident, and this catches accidents. A person determined to move `main` past the
  guard can also edit `staging`; nothing on Free prevents that.
- **A push to `main` that predates the workflow file in that commit isn't checked until the next
  scheduled run**, up to three hours later.
- **Each deployable repo carries its own copy** (`permapress`, `permapress-api`). The script reads
  the repo from the environment; the branch names and the `production` environment are constants
  at its top.
- **Actions minutes.** About one minute per push to `main` and eight scheduled runs a day: roughly
  250 minutes a month per repo against Free's private-repository allowance.
- **Scheduled-run failures email whoever last changed the cron line**, which is how GitHub
  notifies for scheduled workflows.
- **No Cloudron service.** "Deploy watcher" is superseded and kept for its
  reasoning. Grafana on the Cloudron is the only piece that runs on our host.
