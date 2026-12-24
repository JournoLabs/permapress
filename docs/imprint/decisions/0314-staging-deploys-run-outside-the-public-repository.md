# 0314 — Staging deploys run outside the public repository and deploy its commits

- **Status** — Accepted; the clause *so staging and production only ever run public commits* superseded by [0316](./0316-production-may-run-private-extensions-and-says-so.md); the 15-minute timing superseded by [0338](./0338-a-staging-deploy-is-dispatched-and-the-schedule-is-a-fallback.md)
- **Date** — 2026-12-12
- **Argued in** — no study — decided in review
- **Supersedes** — where [0172](./0172-main-is-production.md)'s staging deploy runs
- **Extends** — [0172](./0172-main-is-production.md), [0187](./0187-promote-runs-off-github.md)

## Context

0172 has every push to `staging` that passes CI deploy to staging, from a workflow in this
repository. Once the repository is public, that workflow's run logs are public too. A deploy builds
with every staging value Vercel holds, server-side ones included, and GitHub masks only the values
it stores as its own secrets. A build error that prints its environment would publish the rest.

Production already deploys from a maintainer's machine (0187), so its logs were never public.

## Decision

The staging deploy runs in CI the maintainers run outside this repository. It keeps 0172's rules:
the head of `staging` deploys once CI's **Install, test, build** passed on it here, `main` is its
ancestor and the release gate (0171) is met. It checks out and deploys this repository's commit, so
staging and production only ever run public commits, and Settings shows a sha anyone can look up.

It records each deploy here as a GitHub deployment (environment `staging`), as before, so
`scripts/promote` still finds what has been on staging in this repository. The record links to no
run.

It runs every 15 minutes and by hand. Nothing in this repository starts it, so it needs no secret
here.

## Consequences

- No deploy secret is stored in this repository, and no deploy log is public.
- A staging deploy starts up to 15 minutes after CI passes instead of when it finishes.
- Contributors see whether a commit reached staging from its deployment record, not from a run log.
- `scripts/deploy-vercel` and `scripts/release-gate` stay here and are what the deploy runs, so the
  build and the gate are still readable and testable in public.
