# The Reader

An example reader of [Seed Protocol](https://seedprotocol.io) content: an Astro app that renders
posts, publications, identities and portfolios on demand from their records. The components come from
[`@permapress/reader-ui`](../../packages/reader-ui) and the records from `@seedprotocol/query`. It
runs alone (`bun run dev:reader` from the repository root), and its home page is the network page.

These parts are PermaPress's own, and are what a fork would replace:

- **Handles.** `/@{handle}` asks permapress-api which page a handle opens
  ([0281](../../docs/imprint/decisions/0281-a-handle-is-a-short-address-the-account-holds.md)).
- **Media.** `/media/{tx}` tries PermaPress's gateway before the public ones
  ([0239](../../docs/imprint/decisions/0239-media-is-served-through-the-host.md)).
- **Header and footer links.** `APPLY_LINK`, `PRODUCT_LINKS` and `COMPANY_LINKS` in
  `packages/reader-ui/src/components/HostFooter.tsx`. The company links and **Apply for the beta**
  point at pages the Reader doesn't have, which the site in front of it on `permapress.xyz` serves
  ([0337](../../docs/imprint/decisions/0337-the-site-is-its-own-app-in-front-of-the-reader.md)).
- **Hosting.** The Vercel adapter in `astro.config.mjs`, and the CDN cache headers in
  `src/lib/cacheHeaders.ts`.

The rest of this file covers deploying and running the Reader and the app, two Vercel projects built
from this repository.

## Projects

| Project | Root Directory | Build Command | Output Directory | Domain |
|---------|----------------|---------------|------------------|--------|
| Reader | `apps/reader` | `bun run build` | `dist` | Its own host, behind `permapress.xyz` (0337) |
| App | `apps/web` | `cd ../.. && bun install && bun run build:web` | `dist` | `app.permapress.xyz` |

For the **app** project, set the Vercel **Root Directory** to `apps/web`. Use a build command that installs from the monorepo root so workspace packages resolve.

For the **Reader** project, set **Root Directory** to `apps/reader`. `scripts/deploy-vercel` sets it
for each build from the tree it deploys (the old folder in a tree from before the rename), so the
setting only keeps the dashboard in step.

## Environment variables

### Reader project

| Variable | Example | Purpose |
|----------|---------|---------|
| `SEED_GATEWAY_READ_URL` | `https://api.permapress.xyz/api/seed-gateway` | Our gateway's read base. `/media/{tx}` tries it before the public gateways, so an upload that hasn't settled still loads ([0239](../../docs/imprint/decisions/0239-media-is-served-through-the-host.md)). Staging uses `api.staging.permapress.xyz`. Server-only |
| `PERMAPRESS_API_URL` | `https://api.permapress.xyz` | permapress-api's origin. `/@{handle}` asks it which page the handle opens ([0281](../../docs/imprint/decisions/0281-a-handle-is-a-short-address-the-account-holds.md)); an answer that doesn't come within 2 s is a 404. Unset: the origin of `SEED_GATEWAY_READ_URL`, so neither environment needs it set. Server-only |
| `SITE_PROFILE_TOKEN` | *(optional)* | Turns on `?profile=<token>` CPU profiles of a request; see below. Unset: the parameter is ignored. Takes effect on the next deploy. Server-only |

Record pages cache assembled Seed records through `@seedprotocol/query`'s `CACHE_*` variables. On
Vercel, `CACHE_DIR` defaults to a folder under `/tmp`, since the function directory is read-only;
set `CACHE_ENABLED=false` to turn the cache off.

Every server-rendered request logs `timing <path> …` lines to the runtime logs and, apart from
a redirect, sends a `Server-Timing` header with `response=` when the page's Response exists and
`body=` when its last byte has left, with `blocked` (time the event loop couldn't run), heap and the
function instance (`#1` is a cold start). Publication pages, post pages under a publication,
`/@{handle}` pages and the posts and publications directories also send each data step as it
finishes. A CDN hit
replays the header of the miss that rendered it, so read it beside `x-vercel-cache: MISS`; add a
fresh query string to force one. With `SITE_PROFILE_TOKEN` set, this saves a V8 profile of one
render, which Chrome DevTools' Performance panel or VS Code opens; the summary is also logged as
`profile <path> …` lines:

```bash
curl -s -D - -o posts.cpuprofile "https://permapress.xyz/posts?profile=$SITE_PROFILE_TOKEN"
```

### App project

Keep existing `VITE_*` variables (`VITE_THIRDWEB_CLIENT_ID`, gateway URLs, billing API, etc.).

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_BETA_GATE_ENABLED` | `1` | Gate the web SPA behind invite redeem (`/api/beta`). Off when unset. Desktop ignores. |
| `VITE_MARKETING_ORIGIN` | `https://permapress.xyz` | Apply link on the invite screen (default as shown) |
| `VITE_BETA_API_BASE_URL` | *(omit)* | Optional absolute API origin; default same-origin `/api/beta` |

## Ignored Build Step (optional)

Skip rebuilds when only the other app changed:

**Reader project** — only build when its files change:

```bash
git diff HEAD^ HEAD --quiet -- apps/reader packages/app/src/assets/img packages/app/public
```

**App project** — only build when app files change:

```bash
git diff HEAD^ HEAD --quiet -- apps/web packages packages/app apps/desktop
```

Adjust paths to taste; the goal is to avoid redeploying both on every commit.

## Local development

```bash
bun run dev:web            # Reader + app
bun run dev:web:billing    # also stripe listen → Django webhooks
bun run dev:web:seed-sdk   # build ../seed-protocol-sdk, link: local packages, then dev:web
```

One-time (blocks committing / pushing `link:@seedprotocol` to main):

```bash
git config core.hooksPath .githooks
```

After local SDK work: `bun run seed-sdk:unlink` restores versioned `@seedprotocol` deps before you commit.

Starts the Reader and the Vite app behind a Host-routed **HTTPS** proxy (same public port as `VITE_PORT` / `PORT` / `5173`). Billing is **same-origin** on the app host: Vite proxies `/api/auth` and `/api/billing` to Django (`PERMAPRESS_API_ORIGIN`, default `http://127.0.0.1:8000`).

| Host | Serves |
|------|--------|
| `https://local.permapress.xyz:<port>` | Reader |
| `https://app.local.permapress.xyz:<port>` | Vite SPA (+ billing API proxy) |

`dev:web:billing` runs Stripe CLI `listen` forwarding to Django’s `/api/webhooks/stripe`. Set `VITE_BILLING_ENABLED=1` in the root `.env`.

HTTPS is required so the custom hostnames are a secure context (SubtleCrypto, COOP). Certs are generated into `.local-ssl/` with [mkcert](https://github.com/FiloSottile/mkcert) on first run (regenerated if a required SAN is missing). Manual reset: `rm -rf .local-ssl`.

If those names are missing from `/etc/hosts`, the script runs `sudo ./add_local_hosts.sh` once (password prompt).

Django billing setup: sibling repo `../permapress-api`.

Reader only (no proxy): `bun run dev:reader` → `http://localhost:4321`.

## Routing notes

- **Reader**: every page renders on demand via `@seedprotocol/query` (decision 0082): `/network`,
  `/publications`, `/posts`, `/identities`, `/posts/{post}`, `/{pub}`, `/{pub}/{post}`,
  `/identities/{id}`, `/portfolios/{id}` and `/@{handle}`. `/` and `/read` render `/network`.
- **App** (`app.permapress.xyz`): Vite SPA with browser history routing (`/posts`, not `/#/posts`).
- Legacy hash bookmarks on the app (`/#/posts`) redirect to path URLs on load.
- Desktop Electron keeps hash routing unchanged.

### Local `@seedprotocol/query`

The Reader expects `@seedprotocol/query` resolved the same way as other Seed packages (local monorepo
link until published). Symlink before `dev` / `build`:

```bash
mkdir -p node_modules/@seedprotocol apps/reader/node_modules/@seedprotocol
ln -sfn /path/to/seed-protocol-sdk/packages/query node_modules/@seedprotocol/query
ln -sfn /path/to/seed-protocol-sdk/packages/query apps/reader/node_modules/@seedprotocol/query
ln -sfn /path/to/seed-protocol-sdk/packages/eas apps/reader/node_modules/@seedprotocol/eas
ln -sfn /path/to/seed-protocol-sdk/packages/arweave apps/reader/node_modules/@seedprotocol/arweave
```

**Runtime:** use Bun for Astro (`bun --bun astro …`, already wired into `apps/reader` scripts). Node’s
ESM loader fails on CJS named exports from `pluralize` inside the Seed stack. Set
`ASTRO_TELEMETRY_DISABLED=1` if telemetry probes fail in restricted environments.

