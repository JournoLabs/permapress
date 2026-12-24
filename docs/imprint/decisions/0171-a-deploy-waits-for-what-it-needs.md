# 0171 — A repo merges when it likes; a deploy goes live only once what it needs is live

- **Status** — Accepted; the `main` clauses (*merge to `main` at any time*, *`main` may be ahead of production*) are **superseded by [0172](./0172-main-is-production.md)** (`main` is production; work lands on `staging`); the 15-minute re-check of a parked staging deploy by [0338](./0338-a-staging-deploy-is-dispatched-and-the-schedule-is-a-fallback.md). The gates stand.
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review, with the SDK developer
- **Supersedes** — —

## Context

Three repos ship PermaPress: this one (SPA on Vercel, `apps/site` on Vercel, desktop by tag),
`../permapress-api` (Django + Node sidecars on one Vultr host) and `../seed-protocol-sdk` (the
`@seedprotocol/*` packages on npm, versioned in lockstep, 0.6.10 today).

A change here usually needs a Seed change. Today that is a chain of people waiting on each other:

1. The Seed change is made and tested here through `link:` (`bun run seed-sdk:link`; the API's
   `just seed-sdk-link` packs into `vendor/`).
2. Nothing can merge until the Seed dev publishes by hand (`bun run publish:all`).
3. Each consumer swaps `link:` for the new version, waits for npm, and pushes.
4. Vercel deploys on push. The API deploys when someone runs `update.sh` on the host.
5. When the SPA needs a new endpoint, someone also has to deploy the API first.

Two dependencies are tangled in that list, and they need different fixes:

- **Build-time.** This repo and the API's sidecars import Seed packages. The requirement is met as
  soon as the code is installable; deploy order has nothing to do with it.
- **Runtime.** The SPA calls the API (`apps/web/vercel.json` proxies `/api/{auth,billing,beta,
  auto-publish}`). The requirement is met when the right code is serving.

The guards we have are local. `.githooks` refuses `link:` on `main`, but only when
`core.hooksPath` is set. This repo has no CI on push or PR. Its workflows build the desktop app or
run by hand. The API's CI doesn't run `just seed-sdk-check` or `just lock-check`. The SDK's
`release.yml` runs `npm publish` at a root that is `"private": true`, so it can't publish.
Publishing is manual because the workflow is broken.

## Decision

**Any repo may merge to `main` at any time. Each production deploy has a gate. The gate promotes
only when every requirement is live, and otherwise parks the deploy until it is.**

### Build-time: a Seed version is live when its verified commit is on SDK `main`

What the SDK publishes (agreed with the SDK developer, 2026-10-06):

| rule | detail |
| --- | --- |
| Stable | A `v*` tag publishes all eleven public packages to `latest`, from a GitHub environment limited to `v*` tags. |
| Every push | Every push to any SDK branch, docs-only pushes aside, publishes all eleven at one prerelease once tests pass on that SHA: `{next patch}-{branch}.{commit count}.g{sha7}`, e.g. `0.6.11-next.222.g8b65a15`. Exact per SHA, and ordered by commit within a branch. |
| Dist-tag | The cleaned branch name, `next` on `main`. Names that collide or that npm reads as a version get a `branch-` prefix. It is removed when the branch is deleted; the versions stay. |
| Whole sets | All eleven publish under a temporary tag, then the real tag moves for all of them together. |
| Provenance | npm trusted publishing (OIDC) with provenance. No `NPM_TOKEN`. |

What we do with it:

| rule | detail |
| --- | --- |
| Consumers pin exactly | `@seedprotocol/*` is an exact version in every `package.json` and sidecar lockfile. `link:` is local only, and CI rejects it on every push. |
| Verify, then read | For each `@seedprotocol/*` version in the build, fetch its attestation bundle from the registry and verify it with sigstore. The issuer must be GitHub Actions, the signing workflow `JournoLabs/seed-protocol-sdk/.github/workflows/release.yml`, and the attested digest must equal the integrity in our lockfile. Only then read the commit and ref from the verified statement. `npm audit signatures` alone isn't enough: it accepts valid provenance from any repo. |
| The gate | Every verified commit is an ancestor of `seed-protocol-sdk/main`, or the deploy parks. |
| Orphaned pins fail | When a pinned commit can no longer reach `main` (it isn't on the branch's current head, or its branch is merged or deleted), the gate fails with *re-pin*. It doesn't park. An amend or force-push after we pin is the usual cause. |
| Newer builds warn | When `dist-tags.{branch}` is newer than our pin, the gate warns and names the newer version. It doesn't block. |
| Bumps are pulled | Renovate follows `dist-tags.next` (`followTag: next`) in both consumers, every `@seedprotocol/*` in one PR, sidecar lockfiles included. The SDK sends nothing. |
| Parked deploys are re-checked | A schedule re-runs parked deploys every 15 minutes. That is how a deploy waiting on an SDK merge finds out. |

So a consumer pins a branch build the moment it exists, and pushes. Its CI builds against real
npm bytes. Its deploy parks until the SDK branch reaches `main`. Merges and fast-forwards both keep
the commit, so the same pin passes with no re-bump. If the branch is rewritten after the pin, the
gate says so instead of waiting forever.

### Runtime: compatibility first, the gate second

| rule | detail |
| --- | --- |
| Expand, then contract | API changes add before they remove. An additive API deploy is always safe, so the API never waits for the web. Migrations run **before** containers swap (today `update.sh` runs them after `up -d`). |
| Capabilities | The API's `/health` returns `{ sha, chainId, capabilities: [...] }`. The SPA hides a feature whose capability isn't listed. This is principle 03 (never offer an action we can't perform) applied to our own server. |
| `deploy-requires.json` | Each deployable lists the capabilities it can't ship without, e.g. `{ "api": ["auto-publish.v2"] }`. Most entries are empty, because degrading is preferred. |
| Parking | A deploy whose requirements aren't live exits neutral with *waiting on api: auto-publish.v2*. Every production deploy that succeeds sends `repository_dispatch: upstream-deployed` to the other repo, and its parked deploys re-run. Both repos are ours, so that token is too. The 15-minute schedule is the backstop. |

Capability names, not SHAs: a SHA from one repo can't be ordered against another's.

### Deploys move into CI

- **This repo.** Vercel keeps its preview deploy per branch; production from git is turned off.
  Actions runs CI (frozen lockfile, `seed-sdk:check`, typecheck, `scripts/test-*.ts`, build), then
  both gates, then `vercel deploy --prebuilt --prod` for `apps/web` and `apps/site`. Desktop stays
  tag-driven and takes the build-time gate.
- **The API.** CI builds the images and pushes them to GHCR by SHA. The 1 vCPU host stops
  building. The deploy pulls by SHA, migrates, swaps containers and checks health
  (`update.sh`'s steps, reordered). If health fails, it goes back to the previous SHA. Actions
  triggers it over SSH with a deploy key limited to that one command.

## Alternatives

- **Deploy in order (SDK, then API, then web) from one pipeline.** Rejected: it ties every repo
  to the slowest, and it still breaks the first time someone pushes out of order. Ordering is
  what we do by hand today.
- **A monorepo.** Rejected: the SDK has users who aren't PermaPress, and the API is Python.
  Lockstep versions already give us the monorepo's one useful property.
- **Rely on manual stable releases, faster.** Rejected: it keeps a person in the critical path
  of every consumer merge.
- **The SDK pushes `repository_dispatch` on publish.** This was the first draft. Rejected at the
  SDK developer's suggestion: it keeps a cross-repo credential in the SDK repo, and all it buys
  is latency. Same rule as 0049: push is a latency optimisation, pull is the correctness
  guarantee.
- **A version made from a short SHA alone.** Rejected: a short SHA can be all digits with a
  leading zero, which isn't valid semver. It also doesn't order. Hence `{commit count}.g{sha7}`.
- **Per-PR preview packages (pkg.pr.new).** Rejected for now: our merges are mostly local, so
  branches are pushed but PRs often aren't. Building per branch covers both. pkg.pr.new also
  serves tarball URLs, which the provenance gate can't read.
- **Gate on API SHA or version.** Rejected: nothing orders a permapress SHA against a
  permapress-api SHA. A capability is the actual thing we need.
- **Keep the gate at merge time (block `main`).** Rejected: the point is that pushing never
  waits. `main` may get ahead of production. Production may not get ahead of what it needs.

## Consequences

- The SDK owes the publish pipeline above. What's still open is tracked in
  "Asks for seed-protocol-sdk's release pipeline".
- This repo gets its first push/PR workflow, a deploy workflow, a scheduled re-check, Renovate,
  and the provenance verifier, which the API reuses. The `link:` hooks become a convenience; CI is
  the guard.
- The API gets `/health` capabilities, a GHCR build, migrate-before-swap, a deploy workflow,
  Renovate, and CI steps for `seed-sdk-check` and `lock-check`.
- npm gets a prerelease for every SDK push, eleven packages each time. The dist-tags keep
  `latest` clean. Old prereleases can be deprecated, but never unpublished once a consumer may
  have pinned them.
- `main` can be ahead of production for a while. That is a parked deploy, not a failure, and it
  needs to be visible: the deploy job's summary names what it is waiting on.
- Deferred: a nightly smoke run that checks out all three at `main` and runs one publish → public
  read against the twin chain (`just up-on-twin`). Nothing in the gates depends on it.
