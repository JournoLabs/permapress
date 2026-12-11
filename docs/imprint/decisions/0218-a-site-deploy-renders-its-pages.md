# 0218 — A site deploy goes live only after its public pages render on that deployment

- **Status** — Accepted
- **Date** — 2026-10-23
- **Argued in** — no study — decided in review, after the 2026-10-22 outage
- **Supersedes** — —

## Context

Promoting Seed 0.7.9 took down every Seed-backed page on permapress.xyz. `@seedprotocol/eas`
loads undici through `createRequire(import.meta.url)` on its first EAS request. The site bundles
eas, so the require resolved from the site's chunk, and Vercel's file tracing could not follow
it. The function shipped without undici
("Change request: load undici in `@seedprotocol/eas/node` with a static import").

Every gate passed. `check:site-ssr` imported every page under Node with require(esm) refused,
and the require doesn't run at import time. Nothing in the staging workflow or in
`scripts/promote` requested a page from the deployment, so staging ran the same broken build
unnoticed, and production showed it to readers.

The broken `/network` returned **200**. Astro streams the page, so a render error after the
first bytes lands in the body as "Internal server error" and the document never closes.

## Decision

`scripts/smoke-public-pages.mjs <origin>` renders `/network`, `/posts`, `/publications`,
`/identities` and the first post, publication and identity each index lists. A page passes
when it is a 200 that ends in `</html>` and does not contain `Internal server error`. An index
that lists none of its kind fails, because a Seed read that quietly returns nothing shows as an
empty index, not a crash.

- **Staging:** the Deploy site step runs it on the new deployment's URL. Custom-environment
  deploys take the staging domains at once, so it can't keep a broken site off staging. It fails
  the run, the `staging` GitHub Deployment is marked failed, and `promote` refuses the commit.
- **Production:** `scripts/promote` runs it on the site's `--skip-domain` deployment after both
  builds and before `vercel promote` for either project. On a failure, production is unchanged.
- Deployment URLs sit behind Vercel Deployment Protection. Both read the site project's
  Protection Bypass for Automation secret from `VERCEL_AUTOMATION_BYPASS_SECRET`: a GitHub
  Actions secret for staging, the person's environment for `promote`. `promote` refuses before
  any gate if it is unset, except with `--check`.

`check:site-ssr` also resolves each runtime `require()` with a literal specifier in the built
function, from the function's own files, including calls through a `createRequire` binding.
That catches the 0.7.9 failure at build time, before anything is uploaded.

## Alternatives

- **Status codes only.** Would have passed the broken `/network`.
- **Render in `check:site-ssr`, before upload.** It runs the function on the build machine,
  where resolution can still reach the repo's `node_modules` and the environment isn't Vercel's.
  It stays a fast, offline check; the smoke test reads the real deployment.
- **Probe after `vercel promote` and roll back on failure.** Readers would see the broken
  pages for the length of the probe, and rollback becomes part of every deploy.
- **The web app (`apps/web`) too.** It is a static SPA with no server render. Out of scope here.

## Consequences

- A deploy needs the bypass secret. Staging deploys fail until the
  `VERCEL_AUTOMATION_BYPASS_SECRET` Actions secret exists.
- The smoke test reads OP Sepolia through EAS and Arweave, so an indexer or gateway outage fails
  a deploy. That is the same dependency readers have, and a failed deploy changes nothing.
- An index with nothing in it fails. A host on a chain with no records yet
  ("Design: Permapress without a fixed chain") needs a seed
  record before its first deploy, or this rule revisited.
