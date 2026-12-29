# GitHub Actions Release Setup

This document explains how to set up and use the automated build and release system for Permapress Desktop.

## Overview

The GitHub Actions workflow automatically builds Permapress for macOS and Windows when you create a release tag or manually trigger a release. It creates distributable packages and publishes them to GitHub Releases.

## Features

- Builds for macOS and Windows (Linux is off until its build is fixed)
- A DMG for macOS and an EXE installer for Windows
- Code signing support (macOS and Windows)
- Automatic release creation
- Manual release triggers
- Environment variable injection
- Artifact caching and retention

## Setup Instructions

### 1. Required GitHub Secrets

Add these secrets to your GitHub repository (Settings → Secrets and variables → Actions):

#### Application Environment Variables
```
VITE_THIRDWEB_CLIENT_ID=your_thirdweb_client_id
VITE_MODULAR_ACCOUNT_MODULE_CONTRACT=your_modular_account_module_contract
```

Optional, for syncing the Thirdweb smart wallet address into the Seed client (leave unset to skip smart-wallet resolution):

```
VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS=your_thirdweb_account_factory_contract_address
```

Optional Arweave overrides (hostname only, used for Seed SDK `arweaveDomain` HTTP / hybrid fallback). Set these in the **shell environment** when launching Electron (or in CI for packaged builds) so they are available to the preload script; they are **not** `VITE_*` variables.

```
ARWEAVE_HOST=ar.seedprotocol.io
ARWEAVE_GATEWAY=https://ar.seedprotocol.io
```

Do **not** set `VITE_ARWEAVE_HOST` alone to enable Gateway Hyper — Hyper is selected by transport + sidecar (see below).

#### Gateway Hyper (optional P2P tunnel)

Toggle with one env var. Default is public HTTPS (`http-gateway`) when unset.

Browsers cannot run Holepunch. Use **Path A** (local sidecar) for desktop / local tooling, or **Path B** (app-server proxy) for the hosted web SPA.

| Variable | Role |
|---|---|
| `VITE_SEED_GATEWAY_TRANSPORT` / `SEED_GATEWAY_TRANSPORT` | `http-gateway` (default) \| `hybrid` \| `hyper` |
| `SEED_GATEWAY_HYPER_KEY` | Operator z32 key — **Electron main or permapress-api `seed-gateway-proxy` only**. Never reaches a renderer. There is no `VITE_` form: the web and desktop renderer builds refuse to start if `VITE_SEED_GATEWAY_HYPER_KEY` is set |
| `VITE_SEED_GATEWAY_PROXY_BASE_URL` | Web Path B proxy base — prefer absolute Traefik URL (`https://api.permapress.xyz/api/seed-gateway` or `http://api.local.permapress.xyz/api/seed-gateway`) |
| `SEED_GATEWAY_PROXY_ORIGIN` / `VITE_SEED_GATEWAY_PROXY_ORIGIN` | Vite proxy target only when `VITE_SEED_GATEWAY_PROXY_BASE_URL` is relative (defaults to `PERMAPRESS_API_ORIGIN`) |
| `VITE_UPLOAD_API_BASE_URL` | Optional upload override. Leave unset: uploads go through our gateway (web: the `/api/seed-gateway` proxy; desktop: the Hyper sidecar). A `seedprotocol.io` value is ignored, and there is no fallback. |

##### Desktop — Path A (local sidecar)

```
VITE_SEED_GATEWAY_TRANSPORT=hybrid
SEED_GATEWAY_HYPER_KEY=your_operator_z32_key
```

Electron main starts `@seedprotocol/gateway-hyper` `connectTunnel` on app ready when transport is `hybrid`/`hyper` and a key is set, and stops it on quit. The key stays in main: preload exposes `SEED_GATEWAY_TRANSPORT` to the renderer as `window.ENV`, but not the key. The renderer probes the sidecar's `/info` on 127.0.0.1:1984 and uses it when it answers; in `hybrid` it falls back to HTTPS when it doesn't.

Main reads the key from its own `process.env` only; nothing bakes it into the build. `bun run dev` loads the root `.env`, so dev picks it up. A packaged app launched from Finder or the Dock gets no shell environment, so it has no key and starts no sidecar. To try Hyper in a packaged build, launch the binary from a shell with the key set:

```bash
SEED_GATEWAY_TRANSPORT=hybrid SEED_GATEWAY_HYPER_KEY=<OPERATOR_Z32_KEY> /Applications/Permapress.app/Contents/MacOS/Permapress
```

##### Web — Path B (app-server proxy)

Keep the operator key on **permapress-api** (`SEED_GATEWAY_HYPER_KEY` in `.envs`). The browser
uses an absolute `proxyBaseUrl` so traffic hits Traefik on the API host (local and production
parity with Vercel).

Supported Path B for web: `just up` in [permapress-api](https://github.com/JournoLabs/permapress-api) (Compose service
`seed-gateway-proxy`). Without Docker, run permapress-api's `services/seed-gateway-proxy` by hand.

```bash
# permapress-api
just up

# this repo
VITE_SEED_GATEWAY_TRANSPORT=hybrid
VITE_SEED_GATEWAY_PROXY_BASE_URL=http://api.local.permapress.xyz/api/seed-gateway
bun run dev:web
```

Production (Vercel):

```
VITE_SEED_GATEWAY_TRANSPORT=hybrid
VITE_SEED_GATEWAY_PROXY_BASE_URL=https://api.permapress.xyz/api/seed-gateway
```

Sanity checks:

```bash
curl -sS http://api.local.permapress.xyz/api/seed-gateway/info
# production:
# curl -sS https://api.permapress.xyz/api/seed-gateway/info
```

**Legacy Path A beside Vite** (local sidecar instead of the app proxy) is still available for tooling:

```bash
SEED_GATEWAY_HYPER_KEY=<OPERATOR_Z32_KEY> node scripts/seed-gateway-tunnel-connect.mjs
# curl http://127.0.0.1:1984/info
```

No renderer reads the operator key; use Path B (absolute Traefik `proxyBaseUrl`) for browser
hybrid/hyper.

For parity with the renderer’s Thirdweb client id in packaged apps, you may also set `THIRDWEB_CLIENT_ID` in the same shell environment (preload exposes it as `window.ENV.THIRDWEB_CLIENT_ID`); the renderer still uses `VITE_THIRDWEB_CLIENT_ID` from the Vite build.

#### Code Signing (Optional but Recommended)
```
# For macOS code signing
MAC_CERTS=base64_encoded_p12_certificate
MAC_CERTS_PASSWORD=your_certificate_password
APPLE_ID=your_apple_id
APPLE_APP_SPECIFIC_PASSWORD=your_app_specific_password
APPLE_TEAM_ID=your_apple_team_id
CSC_NAME=Developer ID Application: Your Name (TEAM_ID)

# For Windows code signing
WINDOWS_CERTS=base64_encoded_pfx_certificate
CSC_LINK=base64_encoded_certificate_or_url
CSC_KEY_PASSWORD=your_certificate_password
```

### 2. Code Signing Setup

#### macOS Code Signing
1. Get an Apple Developer certificate from Apple Developer Portal
2. Export it as a .p12 file
3. Convert to base64: `base64 -i certificate.p12 -o certificate.txt`
4. Add the base64 content to `MAC_CERTS` secret

#### Windows Code Signing
1. Get a code signing certificate from a trusted CA
2. Either:
   - Convert to base64 and add to `CSC_LINK` secret
   - Or upload to a secure location and provide the URL

### 3. Creating Releases

#### Automatic Release (Recommended)

Releases come only from `main`, the commit production runs (0172). The workflow refuses a tag or
dispatch on any commit that isn't on `main`.

1. Bump the version (`node scripts/release.js patch`), commit it on a branch, merge into `staging`.
   The script sets the same version in `package.json` and `apps/desktop/package.json`; electron-builder
   reads the second
2. Promote it: `scripts/promote`
3. Tag `main`: `node scripts/release.js tag`. It tags `main` on the clone's
   remote for this repository with the version it carries and pushes only that tag (0339). It
   refuses if the clone's `pre-push` hook won't let the tag through, or if the two `package.json` versions on `main` differ
4. The workflow builds and creates the release. Another builds [the Reader's image](#the-readers-image)

#### Manual Release
1. Go to Actions → Build and Release
2. Click "Run workflow"
3. Enter the version (e.g., `v1.0.0`)
4. Click "Run workflow"

#### Using the Release Script
```bash
node scripts/release.js patch    # Bump patch version (commit it, merge into staging, promote)
node scripts/release.js minor    # Bump minor version
node scripts/release.js version 1.2.3  # Set specific version
node scripts/release.js tag      # Tag the public main and push the tag
```

## Build Outputs

The targets are in the `build` section of `apps/desktop/package.json`.

- **macOS:** a `.dmg` installer (`mac.target` is `dmg`).
- **Windows:** a `.exe` installer (NSIS, electron-builder's default Windows target).

## Installation Instructions

### macOS
1. Download the `.dmg` file for your architecture
2. Open the DMG file
3. Drag Permapress to your Applications folder
4. Launch from Applications or Spotlight

### Windows
1. Download the `.exe` installer
2. Run the installer and follow the setup wizard
3. Permapress will be installed and available in Start Menu

## Troubleshooting

### Build Failures
1. Check the Actions logs for specific error messages
2. Ensure all required secrets are set
3. Verify environment variables are correct
4. Check that the build dependencies are properly installed

### Code Signing Issues
1. Verify certificate is valid and not expired
2. Check that the certificate password is correct
3. Ensure the Apple ID has proper permissions
4. For Windows, verify the certificate is from a trusted CA

### Release Not Created
1. Check that the tag format is correct (`v1.0.0`)
2. Ensure the workflow has permission to create releases
3. Verify the repository has the correct permissions

## Customization

### Adding New Platforms
Add a row to the matrix in `.github/workflows/build-and-release.yml`, with its `platform` naming a
`dist:*` script.

### Adding New Package Formats
Add targets to the `build` section of `apps/desktop/package.json`, then add their file extensions
to the workflow's upload paths and its release-asset copy step.

### Modifying Build Process
Edit the build steps in the workflow file to add custom build steps or environment variables.

## Security Notes

- Never commit secrets to the repository
- Use GitHub Secrets for all sensitive information
- Regularly rotate certificates and API keys
- Monitor the Actions logs for any security issues
- Consider using environment-specific secrets for different deployment stages

## The Reader's image

People who run the Reader on their own server use its Docker image and the folder that starts it,
`deploy/self-host`. A `v*` tag builds both for amd64 and arm64 and checks them
(`.github/workflows/reader-image.yml`), beside the desktop build. The tag has to be the version in
its commit's `package.json`, as `node scripts/release.js tag` makes it. A release made with
**Run workflow** has the desktop builds only: it builds no Reader image, whatever the variable below
says.

Where the repository variable `READER_IMAGE_PUBLISH` is `on`, the workflow then publishes the image as
`ghcr.io/journolabs/permapress-reader:<version>`, attaches `permapress-self-host-<version>.tar.gz` to
the GitHub release, and starts the two together on both architectures. There is no `latest` tag. It
uses the workflow's own token, so there are no secrets to set.

**A published version can't be replaced.** The workflow stops rather than overwrite one. To correct
it, release a new version.

### The first time

1. In the repository's Settings → Secrets and variables → Actions → Variables, add
   `READER_IMAGE_PUBLISH` with the value `on`. This publishes nothing by itself. The next tag does,
   and so does running an earlier tag's workflow again.
2. Make a release as [above](#3-creating-releases) and wait for both workflows.
3. Open the organization's Packages → `permapress-reader`. It should have one tag, the version, and be
   linked to this repository. The versions without a tag are the image for each architecture: never
   delete them, because the tag points at them.
4. GitHub creates the package as private. To let anyone pull it, use Package settings → Change
   visibility → Public. The organization's Packages settings have to allow public packages, and GitHub
   doesn't let a public package become private again.
5. Pull it without an account: `docker logout ghcr.io`, then
   `docker pull ghcr.io/journolabs/permapress-reader:<version>`.

### The release's notes

The desktop workflow writes the notes, so edit them once both workflows are done. An owner updates by
changing `PERMAPRESS_VERSION` and nothing else. When a release changes a file in the folder and needs
the new one, its notes must say:

- that this version needs its own folder, with the archive's name
- to replace `compose.yml`, `Caddyfile` and `nginx.conf` with the archive's, and keep `.env` and
  `branding/`
- which settings are new, renamed or gone, and what to set them to

### When a run fails

- **The release has no desktop files yet:** the Reader's workflow is often done first and makes the
  release, already public, with its folder alone. The desktop workflow adds its files when its builds
  finish. If they fail, the release stays without them until that workflow is run again.
- **Before Publish:** nothing was published. Fix it and release a new version, or run the failed jobs
  again if the cause was outside the code.
- **In Publish:** use **Re-run failed jobs**, not **Re-run all jobs**. The first sends the images that
  were checked, skips what is already there and finishes the rest. The second builds new images, which
  are refused if the version is already published. The version's tag is made only after both images
  are sent.
- **In Verify:** the version is published. If its folder couldn't be downloaded, look for a release
  that is still a draft: publish it and re-run the failed jobs. If the image didn't start, release a
  new version and say in the broken one's notes not to use it.
- **In the desktop workflow's `release` job, once the Reader's release exists:** both workflows add to
  one GitHub release, and whichever is first makes it. If both make it within the same second or so,
  the desktop job can fail to publish its draft. Re-run that job: it finds the release and adds its
  files. Then delete the leftover draft, if there is one. The Reader's workflow needs no re-run.

Each release is also checked as an update from the one before it, which is the highest earlier version
with an archive attached. If that one is broken, delete its archive so the check uses an older one.

Leave the repository's immutable releases setting off: it refuses files added to a published release.

## Staging deploys (decisions 0172, 0314, 0338)

Staging deploys run outside this repository, in CI the maintainers run, so the deploy's secrets and
logs stay private (0314). They deploy the head of this repository's `staging` to the staging
environment: `apps/web` and `apps/reader`, on Vercel. Desktop releases above are unaffected.

A maintainer starts a deploy by hand, for `staging`, a `hotfix/*` branch or a commit. A schedule is
the fallback: it is set to every 15 minutes, but GitHub runs it hours apart (0338). Each run:

1. Takes the head of `staging` (or the given ref). A scheduled run skips a commit that's already on
   staging.
2. Waits for CI's **Install, test, build** to pass on that commit, here.
3. Fails unless `main` is an ancestor of it.
4. Runs `scripts/release-gate` (Node): every `@seedprotocol/*` in `bun.lock` must have npm
   provenance from `JournoLabs/seed-protocol-sdk`'s `release.yml` for exactly the bytes in the
   lockfile (any SDK branch, on staging). `deploy-requires.json` capabilities must be listed by the
   staging API's `/health`. If they aren't, the run is **parked**: a later run retries.
5. Builds and deploys both projects with `scripts/deploy-vercel` to Vercel's `staging`
   environment, and records a GitHub deployment (environment `staging`) for the commit on this
   repository. Promotion reads those.

Until the SDK publishes with provenance, the gate reports `published without provenance` for every
Seed package and staging doesn't deploy. That's intended.

### One-time setup

**Vercel**, in both `permapress-web` and `permapress`:

- A custom environment named `staging`. **No branch tracking**: the staging deploy deploys it,
  after the gate. `vercel.json` in `apps/web` and `apps/reader` also turns off Vercel's git deploys
  for `main` and `staging` (`git.deploymentEnabled`), so neither branch can deploy around CI and
  the gate. Other branches keep their previews.
- Its env vars: the staging values of everything Production sets. For `permapress-web`, that
  includes the `VITE_*` API and gateway URLs and `PERMAPRESS_API_ORIGIN` (the `/api` proxy), all
  pointing at the staging API. It also needs `WEB_PROXY_SECRET`, the same value as the API's: without
  it the API counts everyone on the web app as one visitor (0355). Production needs its own. For
  `permapress`, set `READER_GATEWAY_SECRET`, the same value as the API's, after the API that reads it
  is deployed: without it the Reader's servers share one visitor's gateway limits (0356).
- Its domains, e.g. `app.staging.permapress.xyz` and `staging.permapress.xyz`.

**Branch:** at cutover, `staging` is reset to `main` (0172).

**`deploy-requires.json`** at the repo root lists the API capabilities a deploy can't ship
without: `{ "api": ["auto-publish.v2"] }`. Keep it empty unless a feature can't degrade.

## Production: `scripts/promote` (decision 0187)

Production deploys from a machine that holds the production credentials, never from Actions. A
person runs it; starting it is the approval:

```bash
scripts/promote            # the head of staging on the remote for this repository (0324)
scripts/promote <commit>   # a commit on staging, or on a hotfix/* branch
scripts/promote --check    # eligibility and gates only; agents may run this
caffeinate -i scripts/promote --wait   # approve now, deploy once CI, staging and the gate pass
```

`--wait[=<minutes>]` takes the `y` up front for the commit resolved at start, then polls CI and the
staging deployment every 30 s and re-runs a parked gate every 2 min, for up to 120 minutes by
default, and deploys without asking again. It stops on a failed required CI job, a failed gate or
the time limit. `caffeinate -i` keeps the Mac awake while it waits.

Promote uses the clone's one remote whose URL is this repository, whatever it is called, and
refuses when this checkout's `scripts/promote`, `scripts/deploy-vercel`, `scripts/version`
or `scripts/public-remote` differ from both that remote's `staging` and the commit (0324, 0339). Before asking for `y` it tries the
push to `main` with `--dry-run`, so a `pre-push` hook that would refuse it stops promote before the
deploy.

It refuses a commit that isn't on `staging` (or `hotfix/*`), that `main` isn't an ancestor of,
whose CI jobs didn't all pass, or that never deployed to staging. Then it runs
`scripts/release-gate --env production` against the production API, prints what changed since
`main`, and asks for `y`. It builds `apps/web` and `apps/reader` from that commit with production
values, uploads both without domains, and promotes both only once both are built. It records a
`production` GitHub Deployment, then fast-forwards `main` with `PROMOTE_SHA` set, which
`.githooks/pre-push` requires.

Needs `gh` logged in, and the Vercel CLI logged in to JournoLabs (or `VERCEL_TOKEN`).

## Support

If you encounter issues with the build process:
1. Check the GitHub Actions logs
2. Review this documentation
3. Ensure all prerequisites are met
4. Create an issue in the repository with detailed error information
