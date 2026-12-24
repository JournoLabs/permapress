# 0338 — A staging deploy is dispatched; the schedule is a fallback with no promised time

- **Status** — Accepted
- **Date** — 2026-12-24
- **Argued in** — no study — decided in review
- **Supersedes** — [0314](./0314-staging-deploys-run-outside-the-public-repository.md)'s timing (*It
  runs every 15 minutes and by hand*, *A staging deploy starts up to 15 minutes after CI passes*);
  [0171](./0171-a-deploy-waits-for-what-it-needs.md)'s 15-minute re-check of a parked deploy, for
  staging

## Context

0314 moved the staging deploy out of this repository and had a GitHub Actions schedule start it
every 15 minutes. GitHub doesn't run it that often. From 13 to 23 December 2026 it started 39
scheduled runs, about one in 26 of those due. The gaps between them ran from 2.5 to 21 hours, with
a median of 5.9. In the ten scheduled deploys checked, the deploy started 0.6 to 7.9 hours after CI
passed.

The workflow isn't the cause. The main guard's schedule (0190), every three hours at 17 minutes
past, runs a median of 7 hours apart in this repository and in `permapress-api`. GitHub documents
that scheduled runs can be delayed, and dropped under high load. Runs started by hand begin at
once.

## Decision

**Whoever merges to `staging` and needs it deployed starts the deploy by hand once CI passes. The
schedule stays as a fallback for a commit nobody dispatched and for a parked deploy, and nothing
promises when it runs.**

The cron line stays at every 15 minutes, since a run that finds nothing to do ends in seconds.
0314's other rules stand: where the deploy runs, what it checks and what it records.

The commit's `staging` deployment record is the only evidence that it is on staging. Time passed
since CI isn't.

## Alternatives

- **Start the deploy from this repository when CI passes.** It needs a secret here that can start a
  workflow elsewhere, which 0314 rules out.
- **Poll from another scheduler.** A run every 15 minutes is about 2,900 a month, each billed as at
  least one minute. It costs more than starting a deploy when there is something to deploy.
- **Move the cron off the hour's busy minutes.** The main guard already runs at 17 minutes past and
  is as late.

## Consequences

- A commit merged without a dispatch can wait most of a day to reach staging.
- Contributors can't start the deploy; a maintainer does.
- A parked staging deploy also waits for the next scheduled run, or a dispatch once what it needs is
  live.
- `scripts/promote` is unchanged. It already requires a successful `staging` deployment of the
  commit.
