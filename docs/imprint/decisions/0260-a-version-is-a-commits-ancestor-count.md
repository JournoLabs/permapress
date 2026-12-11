# 0260 — A version is the commit's ancestor count, stamped at build time

- **Status** — Accepted; the number (its Decision's first sentence) superseded by [0312](./0312-a-version-adds-the-repositorys-offset.md)
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Staging and production need to show which web app, API server and Seed SDK they run. Every
`package.json` says `0.0.1`, and `/health` reported only a sha, which doesn't say which of two
deploys is newer.

A version can't be bumped by a commit at deploy time. [0172](./0172-main-is-production.md) has
production run the exact commit staging ran, so a bump commit would itself need CI and a staging
deploy, which would bump again.

## Decision

A commit's version is `git rev-list --count <sha>`, computed by whatever builds or deploys it. It
is a plain integer, shown with the short sha: `1284 · 6da06ce`.

- **permapress:** `deploy-staging.yml` and `scripts/promote` set `VITE_BUILD_VERSION` and
  `VITE_BUILD_SHA` for the build. The staging job checks out full history for this. The number is
  also in the GitHub Deployment's description, which is the record of what ran where.
- **permapress-api:** `scripts/update.sh` writes `DEPLOY_VERSION` and `SEED_SDK_VERSION` to `.env`
  beside `DEPLOY_SHA`. `/health` reports `version` and `seedSdk`; `/api/version` is the same
  response under `/api/`, for the SPA's proxy. Boundary writes the API's Deployment description, so
  the API's number is derived from the Deployment's sha.
- **Seed SDK:** the web app shows the installed `@seedprotocol/sdk`, read by the Vite config. The
  API shows the version `services/feed-publish` pins. Both are listed because they can differ.
- **Display:** the Versions section of Settings. A build no deploy stamped shows `Local`.

## Alternatives

**Count deploys, in a counter or from GitHub Deployments.** The same commit would get a different
number on staging and production, and the point of promote is that they match.

**Semver bumped by hand.** Nobody would judge major from minor on each merge, and a forgotten bump
shows a stale number.

## Consequences

The number rises with every commit, not every deploy, so it skips when several commits land between
deploys. A commit has more ancestors than any of its parents, so a rollback, which is a revert,
gets a higher number than what it replaces. The counts of the two repos are unrelated. A `hotfix/*`
branch can reuse a number staging used, which is why the short sha is always shown beside it.

A shallow clone counts wrong without any error, so anything new that stamps a version needs full
history.
