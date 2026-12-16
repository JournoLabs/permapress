# 0316 — Production may run private extensions beside this repository's code, and says so

- **Status** — Accepted
- **Date** — 2026-12-16
- **Argued in** — no study — decided in review
- **Supersedes** — 0314's clause *so staging and production only ever run public commits*
- **Extends** — [0172](./0172-main-is-production.md), [0187](./0187-promote-runs-off-github.md),
  [0291](./0291-a-feature-can-ship-dark-per-environment.md),
  [0312](./0312-a-version-adds-the-repositorys-offset.md),
  [0314](./0314-staging-deploys-run-outside-the-public-repository.md)

## Context

0314 had staging and production run only this repository's commits, so anyone could look up the
code behind the sha Settings shows. Some work can't be public when it ships: an integration built
for one partner, or a service run under an agreement. Under 0314 the only routes for that work
were to publish it or not to ship it.

How much it matters that people can check the code depends on where the code runs:

- **The desktop app** is installed on people's machines and holds their keys. Whether it is the
  published code is the claim that matters most, and the only one people can check end to end.
- **The API** runs on our servers. Nobody outside can check what it runs, so a promise that it
  runs only public code could never be verified.
- **The web app and the site** are served to the browser, which can inspect what it receives.
  The web app handles wallet sign-in and publishing.

Partner work comes in two kinds. Some changes the app itself, such as a screen or a step in a
flow. Some needs its own data, host or schedule and only talks to PermaPress.

## Decision

**This repository's commit is always the base.** Staging and production run a commit of this
repository, chosen and checked as 0172, 0187 and 0314 describe. Private code can be added beside
that commit in two ways, which can run together. Neither replaces or patches a public file.

**1. Private extensions in the build.** The web app and the site each load any
`experiments/*/index.ts` under their `src` through `import.meta.glob`. That folder isn't in this
repository, and a build without it compiles and runs. That is the build CI tests. The deploy may check out a private set of
extensions into that folder before it builds.

- Extensions plug into extension points that public code defines. An extension point is added
  publicly, when the first extension needs it.
- Each extension is gated by a feature flag (0291), so it can be on in staging and off in
  production.
- An extension set is one commit, pinned for each deploy. A deploy is the pair (public commit,
  extension commit). Staging deploys the newest of each. Promotion deploys the exact pair staging
  ran, and refuses a pair that has no successful staging deployment.
- The version number stays the public commit's (0312). Settings shows the public sha and, when
  extensions are present, *with private extensions* and the extension commit's short sha. The
  deployment record's description says the same.
- **The desktop app never includes extensions.** Its releases are built from a public commit alone.

**2. Private services.** A private service runs as its own process on its own host name and holds
its own data. It talks to the web app, the site and the API only through their public interfaces:
documented endpoints, schemas and records. The web app and the site may link to a private service
or call it, but only behind a feature flag.

**The API may run private code too.** Its deploy may install private Django apps alongside this
repository's, from a list in the deploy configuration, and may start private services in the same
Compose project. `/api/version` reports `privateExtensions: true` and the extension commit's short
sha when any are installed.

## Alternatives

- **Only public code in production (0314 as written).** Partner work would wait until it could be
  published, or be dropped.
- **A private fork deployed in place of this repository.** It allows anything, but the sha in
  Settings would name a commit nobody can look up. People could then verify none of the build,
  including the parts that are public.
- **Extensions only.** Work that needs its own data or host would end up inside the web app or the
  API, where it would share their secrets and their deploy.
- **Private services only.** A partner change to a screen or a flow can't be made from outside
  the app.

## Consequences

- When extensions are present, the web app and the site are no longer fully verifiable. Extension
  code runs in the same page as public code, with the same access to the signed-in wallet session.
  Settings and the deployment record say when that is the case, and which public commit the rest
  of the build is.
- `scripts/deploy-vercel`, `scripts/promote` and the staging deploy carry an optional extension
  commit. Promote's check that a commit was on staging becomes a check on the pair.
- Settings' version section and `/api/version` grow the extension fields.
- An extension point is a public API. Changing one can break a private extension, and CI here
  can't see that. The extension commit's own CI builds it against the public commit it targets.
- A release of the desktop app stays reproducible from this repository alone.
- Self-hosted installs build without extensions, as CI does.
