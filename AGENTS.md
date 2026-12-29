# PermaPress

A publishing product built on permanent, content-addressed records: post content and images live on
Arweave, and each publication is attested on Ethereum via EAS. Bun workspaces.

| path | what |
| --- | --- |
| `packages/app` | The React SPA. Almost all product code lives here. |
| `packages/imprint` | `@permapress/imprint`: the Imprint tokens (`styles/tokens.css`), paths, slugs, accents, chain profile. Shared by the SPA and the Reader |
| `packages/reader-ui` | `@permapress/reader-ui`: React components for public pages (masthead, article, record panel), rendered by `apps/reader` |
| `packages/vite-config` | Shared Vite config for the renderers, including the local-twin plugin |
| `apps/web` | Vite host for the SPA |
| `apps/desktop` | Electron wrapper |
| `apps/reader` | `@permapress/reader-app`, the Reader. Astro. The **public web tier**: post, publication and identity pages — see below |
| `prototype/` | Twenty-three design studies and their click-throughs, as standalone HTML documents |
| `docs/imprint/` | **What those studies decided** |

## Design: read `docs/imprint/principles.md` before touching UI

The design system is called **Imprint**. It was argued out across twenty-three component studies and the
conclusions are written down. Do not re-derive them from the prototypes, and do not treat the
prototypes as authoritative — three values have already drifted between studies and
[`docs/imprint/README.md`](./docs/imprint/README.md#known-drift-found-while-harvesting) lists which.

- **[`docs/imprint/principles.md`](./docs/imprint/principles.md)** — the numbered rules. Source of truth.
  Short on purpose.
- **[`docs/imprint/decisions/`](./docs/imprint/decisions/)** — why each value is what it is, including
  the values that were tried and rejected. Check here before picking a colour, a token name or a
  label.
- **[`docs/imprint/open-questions.md`](./docs/imprint/open-questions.md)** — what is genuinely still
  undecided.
- **[`docs/imprint/schema-gaps.md`](./docs/imprint/schema-gaps.md)** — fields the design needs that the
  model doesn't have.

Imprint binds the authoring app and every page that shows someone's records. The site's
pages (the homepage and the other pages about PermaPress) live outside this repository, in an app in
front of the Reader ([0337](./docs/imprint/decisions/0337-the-site-is-its-own-app-in-front-of-the-reader.md)).
They have their own design and none of the rules below bind them
([0311](./docs/imprint/decisions/0311-marketing-has-its-own-design.md)).

**If a principle blocks you, that is a decision to make and record — not a decision to route around.**
Add a new record in `decisions/`, mark the old one superseded. Never edit an accepted record in place.

### The five that get violated most

1. **Blue means exactly one thing: there is a record of this and you can check it yourself.** Nothing
   else may be blue — not links (including links in running prose), not primary buttons, not
   selection, not draft state, not focus. See [0100](./docs/imprint/decisions/0100-focus-is-ink-not-seal.md).
2. **There is no publish green, no warning yellow and no link colour.** `#00BA7C` is retired. Primary
   actions in the authoring app use `--press` (`#C026D3`); they may not use seal
   blue. Published prose links stay ink. See [0088](./docs/imprint/decisions/0088-authoring-app-is-a-tool.md),
   [0090](./docs/imprint/decisions/0090-press-is-fuchsia.md).
3. **Never display a number the product cannot observe, and never offer an action it cannot perform.**
   No view counts, no follower scores, no email capture on a published page. Follower counts stay
   off the profile even once Follows exist and the numbers are observable.
4. **Publish and Unpublish are the author-facing verbs.** *Sealed* is the internal name for an
   attested version — docs and code, not the byline. Unpublish takes the page off the host; it does
   not claim the bytes are gone. See [0085](./docs/imprint/decisions/0085-publish-unpublish.md).
5. **Hues 190–225 are reserved for the seal; 275–310 are reserved for `--press`.** Any code that
   generates a colour — avatars, accents, anything — must skip both bands.
   See [0090](./docs/imprint/decisions/0090-press-is-fuchsia.md).

PermaPress does not compete on text editing
([0089](./docs/imprint/decisions/0089-compose-elsewhere-rss-is-premium.md)). Premium ships first as
an RSS → schema map. The in-app editor is import cleanup; do not open an editor study or redesign
against open question #2.

## The public web tier

The Reader, `apps/reader`, renders the public post, publication and identity pages. On
`permapress.xyz` it sits behind the site, which passes it every path that isn't a site page and
doesn't cache ([0337](./docs/imprint/decisions/0337-the-site-is-its-own-app-in-front-of-the-reader.md)).
Record assembly is `@seedprotocol/query`
([0082](./docs/imprint/decisions/0082-public-reads-via-query.md)). Routes use
`{slug}-{trunc}` ([0083](./docs/imprint/decisions/0083-slug-and-uid-trunc.md),
[0084](./docs/imprint/decisions/0084-identity-url-slug-trunc.md)); post routes are
[0135](./docs/imprint/decisions/0135-a-post-may-be-in-many-titles.md). Revoked seeds are a host 404
([0081](./docs/imprint/decisions/0081-revoked-is-host-404.md)).

**HTML caching runs Phase 1 today, not 0049.** Each record page, directory and share image sends a
URL-keyed `s-maxage` with `stale-while-revalidate` (`apps/reader/src/lib/cacheHeaders.ts`): 60 s on
post pages, 15 s on publication, identity and portfolio pages and the directories, 120 s on other
404s, 300 s on share images. A post route's 404 gets 10 s and no stale serve, so a click in the
seconds after a Publish doesn't cache it for every reader
([0290](./docs/imprint/decisions/0290-view-page-waits-for-the-host.md)). A share image missing an
image it names gets the directories' 15 s, and `/@{handle}` answers a 404 with 15 s and no stale
serve when the API is unavailable. A post page whose body no gateway served yet gets 15 s and no stale serve;
Query reads that body again on its next read, cached or not. When EAS doesn't answer for a
post's history, its post page gets the same 15 s and no stale serve, and its `/v/{version}` pages
answer 503 with those headers rather than a 404.
There is no head probe, no render key and no KV store. `/posts/live?post={uid}`, which the app asks
before it offers View page (0290), says only whether a post's page is up. Query's item cache
checks EAS before it reuses an assembled record, so a fresh render reads the current head, but a cached page does not:
a new version, a masthead change or an Unpublish reaches it after up to its `s-maxage` plus one
stale serve. The target is [`decisions/0049`](./docs/imprint/decisions/0049-pull-revalidation.md),
with the render key from [0136](./docs/imprint/decisions/0136-render-key-includes-the-publication.md),
the chain id from [0156](./docs/imprint/decisions/0156-cache-keys-name-the-chain.md) and the pin
times from [0211](./docs/imprint/decisions/0211-a-pin-is-a-version-and-a-time.md). Where the rules
below name render keys, the probe or revalidation, they describe that target.

**Anyone can run the Reader as their own site**, so it can't assume it is permapress.xyz. Its
address, name and what it shows come from `SITE_*` settings
([`apps/reader/README.md`](./apps/reader/README.md#site-settings)), read by
`apps/reader/site-settings.mjs`; permapress.xyz's are `SITE_PERMAPRESS=on`, which builds need too.
What a site shows is decided in one module, `apps/reader/src/lib/siteScope.ts`
([0357](./docs/imprint/decisions/0357-a-reader-shows-the-network-or-the-titles-its-owner-lists.md)):
a new route or list asks it rather than deciding, and a new page file needs a `ROUTES` entry there
or it is a 404. A page that throws answers `pages/500.astro`, which nothing caches.
`bun run check:reader-scope` checks the built function under each kind of settings.

**A second build, for Node, is what someone runs on their own server.** `bun run build:reader:node`
builds it, `apps/reader/server.mjs` starts it, and `deploy/self-host` holds its image and the Compose
folder an owner runs, with nginx as the page cache
([0359](./docs/imprint/decisions/0359-a-readers-own-server-keeps-pages-as-its-headers-say.md))
and Caddy in front. Only this build has `/health`. CI's `Reader image` job runs
`check:reader-node`, then builds the image and runs `check:reader-image`, `check:page-cache` and
`check:self-host`. All but the first need Docker, and `bun run check` runs none of them. A failed
`Reader image` doesn't stop `scripts/promote`
([0360](./docs/imprint/decisions/0360-a-failed-image-check-doesnt-hold-up-a-deploy.md)).

The things most likely to be got wrong:

- **A version uid is not fixed text; a version as of a time is.** A `patch` Publish (the default,
  **Publish updates**) attests onto the current version under the same uid. So a pin is a version
  uid and a time, and pinned reads pass `asOf`
  ([0211](./docs/imprint/decisions/0211-a-pin-is-a-version-and-a-time.md)). In the target, render
  caches are keyed by `hash(chain id + theme version + masthead version@time | host + post
  version@time)` and are immutable. Theme version is the Imprint typesetting build. Masthead
  version is the attested version of the title in the path (or `host`), because the post page
  prints that title’s name and mark. Each *version@time* is a pin's time under a title, else the
  newest attestation on that head version. Chain id leads every cache key, pointers and 404s
  included, because a fork shares its parent’s uids. Only the slug-trunc pointer is ever
  revalidated. Query’s Seed JSON cache is a third layer — do not merge it
  with the HTML cache.
- **A post’s `publication` pointer is not membership.** A post is in a title only when that title
  has a live Inclusion naming it, or the same wallet attested both seeds
  ([0132](./docs/imprint/decisions/0132-inclusion-needs-both-sides.md)). A post may be in many
  titles; each renders the version it pinned, and all of them name one canonical home
  ([0134](./docs/imprint/decisions/0134-inclusion-pins-a-version.md), 0135).
- **Push invalidation is a latency optimisation; pull revalidation is the correctness guarantee.** A
  publish hook cannot know about a version sealed by another Seed client. Never make correctness
  depend on it.

Also: the target's probe queries **EAS only** (via `@seedprotocol/query`). Arweave is append-only and
content-addressed, so a transaction already read is never re-fetched and never re-probed.

## Branches: `staging` is where work lands; `main` is production

[0172](./docs/imprint/decisions/0172-main-is-production.md) applies here and in `permapress-api`.

- **Base work on `staging` and merge into `staging`.** Feature branches and worktrees branch from
  `staging` and merge back into it. Once CI passes, a maintainer starts the
  staging deploy of its head
  ([0314](./docs/imprint/decisions/0314-staging-deploys-run-outside-the-public-repository.md)). A
  schedule is the fallback, and can take hours
  ([0338](./docs/imprint/decisions/0338-a-staging-deploy-is-dispatched-and-the-schedule-is-a-fallback.md)).
  The commit's `staging` deployment record shows that it is there.
- **`main` is the commit production runs. Never commit, merge or push to it.** Only
  `scripts/promote` moves it ([0187](./docs/imprint/decisions/0187-promote-runs-off-github.md)), by
  fast-forward, to a commit already on `staging` that is deployed to staging, passes
  [0171](./docs/imprint/decisions/0171-a-deploy-waits-for-what-it-needs.md)'s gates and is approved.
  It moves only after production is running that commit, and never backwards.
- **`main` is always an ancestor of `staging`.** Don't merge `main` into `staging`, except the
  back-merge after a hotfix.
- **Hotfix:** branch `hotfix/*` from `main`, deploy it to staging by dispatch, promote it, then
  merge `main` into `staging`.
- **Rollback** is a revert on `staging` (or a hotfix), promoted like anything else.
- Staging may run Seed builds from any SDK branch; production only Seed commits on SDK `main`.
- A deployed commit's version is its ancestor count plus its `.version-offset`, stamped at build
  time and shown in Settings with the Seed SDK's
  ([0260](./docs/imprint/decisions/0260-a-version-is-a-commits-ancestor-count.md),
  [0312](./docs/imprint/decisions/0312-a-version-adds-the-repositorys-offset.md)).
  Nothing commits a bump.
- Both environments attest on OP Sepolia, so what you publish on staging is a real, public
  attestation. Caches and Auto-publish grants are per environment
  ([0173](./docs/imprint/decisions/0173-auto-publish-grants-are-per-environment.md)).
- **Install the hooks once per clone:** `git config core.hooksPath .githooks`. `pre-push` refuses
  any update to `main` unless `scripts/promote` is making it. Agents get the same rule from
  `.claude/hooks/guard-main.sh`, which also keeps them from running `scripts/promote`: a person
  starting it is the production approval. A push to `main` from a clone without the hooks still
  opens a `main-guard` issue ([0190](./docs/imprint/decisions/0190-main-is-watched-by-a-workflow.md)).

### Feature flags: merging to `staging` without shipping

Work testers should see but production shouldn't can land on `staging` dark, behind an entry in
the root `features.json` ([0291](./docs/imprint/decisions/0291-a-feature-can-ship-dark-per-environment.md)).
A flag hides a surface. It doesn't hold back a migration, a Seed bump, a shared-component change or
a changed endpoint; work that is mostly those stays on its branch.

**To add one**, add an entry and gate the surface on it:

```json
{ "stand-ins": { "on": ["development", "preview", "staging"], "api": ["stand-ins"], "decision": "0251" } }
```

`on` takes `development`, `preview`, `staging` and `production`. `api` is optional: capabilities the
feature needs from the API, read from `/api/version` (0171); the feature stays hidden until every one
is listed. In code, `useFeature('stand-ins')` from `~/helpers/features` checks both; `featureOn` checks
the flag alone and is for flags without `api` or code outside React. A feature that spans the API
gets the same name in `../permapress-api/features.json`, and its capability is listed only where
its flag is on there.

**To turn one on for testers first**, list environments in `testers` as well as `on`, never the
same one in both ([0305](./docs/imprint/decisions/0305-a-flag-can-be-on-for-testers-only.md)). There
the feature is on only for wallets staff tick it for under **Testers** in the API's Django Admin.
`useFeature` asks `/api/auth/features` for the signed-in wallet's list; signed out, and in
`featureOn`, it is off. The API entry needs the same `testers` list, and `preview` may be in the
web's `testers` only if it is also in `on`. Opening it to everyone is moving the environment from
`testers` to `on`.

**To ship one**, add `production` to `on` in a commit on `staging` and promote it. **To remove one**,
in the next change after it ships, delete the entry and every `featureOn`/`useFeature` call for it
(TypeScript flags any you miss), in both repos. `bun run test:features` checks the file and warns
about a flag that is on everywhere. A dropped feature loses its code and its entry together.

The environment comes from `VITE_PERMAPRESS_ENV`, set by the staging deploy and `scripts/promote`.
Unset, the dev server is `development`, a Vercel branch build is `preview`, and anything else,
desktop included, is `production`. An unknown value is `production`. Service wiring
(`VITE_BILLING_ENABLED`, `VITE_PERF_PROFILE`) stays in environment variables.

## The Seed SDK is someone else's repo

`../seed-protocol-sdk` is the source of the `@seedprotocol/*` packages. Read it to understand
what a package does; **never edit, branch or commit there unless the user expressly asks in that
chat.** When a fix belongs in the SDK, write it up for the SDK's maintainers, and park the
PermaPress side on a `wip/` branch until a release ships. Agents are held to this by hooks: `restrict-write-dirs.sh` refuses Edit and
Write outside this repo and `../permapress-api`, and `guard-seed-sdk.sh` lets a Bash command that
names the SDK, or runs inside it, only read. When the user does ask for an SDK edit, they turn the
hook off for that session.

Bump `@seedprotocol/*` packages together, to one version. The SDK's clients
(`BaseEasClient`, `BaseQueryClient`, the Arweave client) are module-level registries, so a page
must load exactly one copy of `@seedprotocol/eas` and `@seedprotocol/arweave`. Two versions, or
one package pre-bundled separately by Vite, give two registries: one stays unconfigured and falls
back to its defaults without any error. After a bump, check that each package appears once in
the bundle.

A bump also removes the PermaPress workarounds the new version's changelog fixes. Past bumps
changed only `package.json` and `bun.lock` and left fixed workarounds in place: the 0.7.6 Vite
interop, the 0.7.8 nested-worker shim, and the 0.7.9 write queue and `before` option.

## Issues: board 4 tracks what's in progress

Work in both repos is tracked as issues in `JournoLabs/permapress` on
[board 4](https://github.com/orgs/JournoLabs/projects/4), grouped into milestones, with statuses
that follow branch, `staging` and production. Every commit names its issue (`Refs #N`,
`Completes #N`) or says `Refs: none`; `.githooks/commit-msg` checks it. Statuses, flags, Release
and the reconcile script are in [`docs/issue-tracking.md`](./docs/issue-tracking.md).

Contributing (decision records, which branch a PR targets) is in
[`CONTRIBUTING.md`](./CONTRIBUTING.md).

## Conventions

- Bun, not npm. TypeScript throughout.
- Match the surrounding file's idiom, naming and comment density.
- Prefer editing an existing file over adding one.
- `type-check` covers the app, `apps/web`, the Vite configs (`tsconfig.node.json`), `scripts/*.ts`
  and the `*.test.ts(x)` files of the app, `packages/imprint`, `packages/reader-ui` and `apps/reader`
  (`tsconfig.test.json`, under the root's loose settings); `lint` covers the same `.ts` files. The
  `.mjs` and `.js` scripts are neither type-checked nor linted.
- Tests are the `test:*` scripts in `package.json`; CI runs every one. Each loads
  `scripts/test-network-guard.mjs`, which blocks any host that isn't loopback or in
  `scripts/test-network-allowlist.json`, and fails the test even if the error is caught.
  `test:network-guard` fails when a `test:*` script leaves the guard out. Stub the request, or add
  the host to the allowlist with a reason. A test that must reach a real service is a `live:*`
  script, which CI doesn't run.
