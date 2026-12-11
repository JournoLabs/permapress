# 0291 — A feature can be on in staging and off in production; `features.json` in each repo says where

- **Status** — Accepted
- **Date** — 2026-11-08
- **Argued in** — no study — decided in review. Re-argues the unmerged `feat/feature-flags` record
  of 2026-10-11, whose number (0189) went to another record.
- **Supersedes** — —
- **Extends** — [0171](./0171-a-deploy-waits-for-what-it-needs.md) (capabilities),
  [0172](./0172-main-is-production.md) (staging is what gets promoted),
  [0260](./0260-a-version-is-a-commits-ancestor-count.md) (deploys stamp the build)

## Context

Staging is where testers see work before it ships. Under 0172 it is also the only road to
production: `scripts/promote` (0187) fast-forwards `main` to a commit on `staging`, so everything
merged before that commit goes too. Nothing can be promoted around a merge in the middle.

So work that testers should see but production shouldn't yet has nowhere to land.
`feat/split-large-publishes` is held off `staging` until `live:publish-large` runs against the
twin; `feat/stand-ins` is 136 commits behind and spans both repos. Each drifts while it waits.
The other options are the ones the October draft weighed, and none has changed:

- **Revert on `staging` before promoting** (0172's rollback). Testers lose the feature when we do.
- **A branch's Vercel preview.** One person, one URL, and the API has no per-branch deploy.
- **A third environment.** Another Vultr host, Postgres, Redis, secrets and Vercel environment for
  a team of one or two.

Two things have moved since that draft, and both make this smaller:

- **Deploys already stamp each build.** 0260 has `ci/deploy-staging` and `scripts/promote` set
  `VITE_BUILD_VERSION` for the build, and the API's `update.sh` writes `DEPLOY_VERSION` to `.env`.
  Naming the environment is one more variable on the same paths.
- **The SPA's proxy already reaches `/health`.** 0260 added `/api/version`, the same body as
  `/health` (capabilities included) under `/api/`, with a Vercel function and a dev-proxy entry.
  The draft's `/api/health` would duplicate it.

0171's rule that *the SPA hides a feature whose capability isn't listed* was never built: nothing in
`packages/app` reads capabilities. Only the deploy gate reads them, through `deploy-requires.json`.

[0227](./0227-the-profiler-is-compiled-in-by-a-flag.md) is the one build-time flag we have, and it is
a precedent with a limit: it is compiled out of production because the profiler is never meant to run
there.

## Decision

**Work that isn't ready for production can land on `staging` dark. Each deployable repo has a
`features.json` at its root that names each flagged feature and the environments it is on in. A
feature is off everywhere it isn't listed. The SPA reads capabilities from `/api/version` and hides
a flagged feature whose capability the API doesn't list.**

### The file

A flag for stand-ins, say, would read:

```json
{
  "stand-ins": { "on": ["development", "preview", "staging"], "api": ["stand-ins"], "decision": "0251" }
}
```

| key | meaning |
| --- | --- |
| name | kebab-case. The same name in both repos when a feature spans them |
| `on` | environments it's on in, at least one. Web: `development`, `preview`, `staging`, `production`. API: `development`, `staging`, `production` |
| `api` | web only, optional. Capabilities the feature needs from the API (0171). It is on only when every one is listed |
| `decision` | optional. The record that introduced the feature, so whoever removes the flag knows what to read |

The file ships empty. No held branch is ported into this change; the first one to rebase adds its
own entry.

### Which environment a build is in

**Unknown means production.** A build that can't tell where it is shows no dark features.

| repo | how it knows |
| --- | --- |
| web | `VITE_PERMAPRESS_ENV`, set by `ci/deploy-staging` (`staging`) and `scripts/promote` (`production`) beside 0260's `VITE_BUILD_VERSION`. A value that isn't one of the four is production. Unset: the Vite dev server is `development`, a Vercel branch build (`VITE_VERCEL_ENV=preview`) is `preview`, and anything else, desktop included, is `production` |
| API | `PERMAPRESS_ENV`, from Boundary's `vars.environment` (`infra.json`: `production`, `infra.staging.json`: `staging`) through `update.sh` into `.env`, beside 0260's `DEPLOY_VERSION`. Unset: `development` under `DEBUG`, otherwise `production`. `/health` and `/api/version` report it as `environment` |

### Turning a feature on is a commit

Turning a feature on in production means adding `production` to its `on` in a commit that lands on
`staging` and is promoted like any other. It's in git history and in `promote`'s list of what
changes. The web reads flags at build time and the API at start. Nothing flips them at runtime.

### Flags and capabilities

- **A web feature that calls an endpoint the API might not serve lists that capability in `api`.**
  It shows only where its flag is on *and* `/api/version` lists the capability. It stays hidden
  until the API has answered, and when the API isn't configured or doesn't answer. That is 0171's
  rule, principle 03 applied to our own server.
- **A dark API feature is a capability listed only where its flag is on.** Where it is off, the
  capability is missing and its views answer 404.
- `deploy-requires.json` is unchanged. A flagged web feature degrades, so it doesn't list its
  capability there.

### A flag is temporary

When a feature is on in production, the next change to it deletes the flag and its checks.
`test:features` warns about a flag that is on in every environment. When we drop a feature, its
code and its entry go together.

### What a flag can't hide

A flag hides a surface. It doesn't hold back a migration, a change to a shared component, a
dependency or Seed bump, or a change to an existing endpoint's behaviour; those ship when they are
promoted. Work that is mostly those, such as `feat/split-large-publishes`'s change to how every
large publish is cut into parts, waits on its branch or is reverted on `staging`, as before.

Unlike 0227's profiler, flagged code is in the production bundle. It is code headed for production,
reviewed and promoted like the rest, so the bytes are the accepted cost, and its names are visible.
Anything that must not appear in a production bundle can't be flagged.

### Configuration is not a flag

`VITE_BILLING_ENABLED`, `VITE_BETA_GATE_ENABLED` and 0227's `VITE_PERF_PROFILE` say whether a
service or a tool is wired into a build. They stay environment variables.

## Alternatives

- **A third environment.** Rejected for cost. It would be one more name in `on` later.
- **Vercel environment variables per feature.** Invisible to review and to `promote`'s summary,
  and Vite inlines them at build time, so a change still waits for a build.
- **Runtime flags, from the API or a flag service.** Every page load would wait on a fetch before it
  knows what to render, and a service is a vendor. The one to revisit if we ever need to turn
  something off in production faster than `promote` runs.
- **Flags as API capabilities only.** A capability says what the server *can* do. Whether testers
  should see a web-only surface isn't the API's business, and web-only features would go dark
  whenever the API was unreachable.
- **Compile flagged code out of production, as 0227 does.** Each check would have to be a
  build-time constant, and a missed one fails silently. The profiler earns that because it never
  ships; a flagged feature is meant to.
- **A new `/api/health` route,** as the October draft had. `/api/version` already serves the body.
- **Ship the capability reader alone.** It makes 0171 true but still gives held work nowhere to land.

## Consequences

- **Web.** `features.json` at the root. `~/helpers/features` resolves the environment and answers
  `featureOn(name)` (flag only) and `useFeature(name)` (flag and `api`). `~/helpers/apiCapabilities`
  reads `capabilities` from `/api/version` once per page load. `ci/deploy-staging` and
  `scripts/promote` set `VITE_PERMAPRESS_ENV`. `test:features` checks the file.
- **API.** `features.json` at the root and `feature_on(name)` in `permapress_api.features`.
  `PERMAPRESS_ENV` comes from Boundary through `update.sh`. `/health` adds `environment`.
- **Branch previews depend on Vercel exposing system variables** (`VITE_VERCEL_ENV`). If that is off,
  a preview build behaves as production. Safe, less useful.
- **Every flag is a branch in the code until it's removed.** The removal rule is all that keeps the
  count bounded.
- `apps/site` reads no flags yet. When a public page first needs one it imports the same helper.
