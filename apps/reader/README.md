# The Reader

An example reader of [Seed Protocol](https://seedprotocol.io) content: an Astro app that renders
posts, publications, identities and portfolios on demand from their records. The components come from
[`@permapress/reader-ui`](../../packages/reader-ui) and the records from `@seedprotocol/query`. It
runs alone (`bun run dev:reader` from the repository root). Its home page is the network page, or on
a site that lists titles, its one title or a list of them.
A build needs the site's own settings; see [Site settings](#site-settings). The dev server needs none
and runs as `permapress.xyz`.

These parts are PermaPress's own, and are what a fork would replace:

- **Handles.** `/@{handle}` asks permapress-api which page a handle opens
  ([0281](../../docs/imprint/decisions/0281-a-handle-is-a-short-address-the-account-holds.md)).
  On only with `SITE_PERMAPRESS=on`; otherwise every `/@{handle}` is a 404.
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

### Site settings

`bun run build` in `apps/reader` reads these, fails if they are wrong, and records them in the built
function. A server that runs with `SITE_SCOPE` or `SITE_PERMAPRESS` set reads all its settings from
its own environment instead of the record, and a wrong one stops it, naming the setting. A change
needs a restart or a new build. A record ID is the full one, `0x` and 64 hex digits; **Copy ID** in
the app gives it. Lists of IDs are separated by commas.

| Variable | Example | Purpose |
|----------|---------|---------|
| `SITE_ADDRESS` | `words.example.org` | Required. The site's host name, with no `https://`, port or path. Canonical links, share images and the addresses pages print use it. On a `network` site, the canonical links of a title with its own site, and of its posts, name that site instead ([0361](../../docs/imprint/decisions/0361-a-title-names-its-own-site-as-the-original.md)) |
| `SITE_SCOPE` | `titles` | Required. `network` shows everything on the chain. `titles` shows the titles in `SITE_TITLES` and what belongs to them |
| `SITE_TITLES` | `0x…, 0x…` | With `titles` only, and required there. The titles to show. `/` redirects to a single one, or lists several in this order |
| `SITE_NAME` | `Example Words` | The name in the header, footer and page titles. Unset: the address |
| `SITE_HIDDEN` | `0x…` | Records the site leaves out, in either scope: a title and its posts, a post, a person's page or a portfolio. An ID can't also be in `SITE_TITLES` |
| `SITE_INDEX` | `on`, or `0x…, 0x…` | With `network` only. `on` lets search engines index every page. Title IDs let them index those titles and their posts, and nothing else ([0362](../../docs/imprint/decisions/0362-a-network-sites-owner-lists-the-titles-to-index.md)); an ID can't also be in `SITE_HIDDEN`. `off` when unset. A `titles` site is indexed but for people's pages |
| `SITE_CREDIT` | `off` | `off` removes **Built with PermaPress** from the footer. `on` when unset |
| `SITE_BRANDING_DIR` | `/srv/branding` | A folder holding `logo.svg` or `logo.png` for the header and `icon.png` for the tab, each up to 1 MiB and each optional. Read by the running server, so a build doesn't record it and a Vercel function has no folder to read |
| `SITE_PERMAPRESS` | `on` | For `permapress.xyz` itself, in place of the ones above. `scripts/deploy-vercel` and CI set it |

`src/lib/siteScope.ts` decides what a site shows, and every route and list asks it
([0357](../../docs/imprint/decisions/0357-a-reader-shows-the-network-or-the-titles-its-owner-lists.md)).
A new page file needs a kind in its `ROUTES`; without one it is a 404.

`bun run check:reader-scope`, after a `SITE_PERMAPRESS=on` build, runs the built function under each
kind of settings against a stub network on loopback and reads its pages.

### Reader project

| Variable | Example | Purpose |
|----------|---------|---------|
| `SEED_GATEWAY_READ_URL` | `https://api.permapress.xyz/api/seed-gateway` | Our gateway's read base. `/media/{tx}` tries it before the public gateways, so an upload that hasn't settled still loads ([0239](../../docs/imprint/decisions/0239-media-is-served-through-the-host.md)). Staging uses `api.staging.permapress.xyz`. Server-only |
| `READER_GATEWAY_SECRET` | *(a long random value)* | The same value as permapress-api's, a different one per environment. This server's reads of our gateway then have their own limits ([0356](../../docs/imprint/decisions/0356-the-readers-servers-have-their-own-gateway-limit.md)). Set it only once the API that reads it is deployed, and clear it before rolling that API back: an older one answers 404, which reads as a missing item. Unset: they share one visitor's. Server-only |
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

## On a server of your own

`deploy/self-host` is the folder an owner runs with Docker Compose: the Reader, nginx as its page
cache and Caddy for certificates and compression. It needs `compose.yml`, `.env.example`,
`Caddyfile`, `nginx.conf` and `branding/`. No image is published yet, so build one from the
repository root and name it in `.env`:

```bash
docker build -f deploy/self-host/Dockerfile --build-arg VERSION=0.0.0 --build-arg COMMIT=local -t permapress-reader:local .
cp deploy/self-host/.env.example deploy/self-host/.env
```

In `deploy/self-host/.env`, fill in the site's settings, set `PERMAPRESS_VERSION=local` and add
`READER_IMAGE=permapress-reader`. To try it without a domain, set `COMPOSE_PROFILES=http` and open
`http://127.0.0.1:8080` after:

```bash
cd deploy/self-host && docker compose up -d
```

`bun run check:self-host <image:tag>` runs copies of the folder against a stub network on loopback
and reads the sites through Caddy. With `--from <folder> <version>` it also updates an older folder
and image to the current ones.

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
  `/identities/{id}`, `/portfolios/{id}` and `/@{handle}`. `/` and `/read` render `/network`; [site
  settings](#site-settings) can change what `/` answers and close the lists and `/@{handle}`.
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

