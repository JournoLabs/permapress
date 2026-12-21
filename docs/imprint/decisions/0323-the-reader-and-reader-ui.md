# 0323 — The public pages app is the Reader, `apps/reader`; its components are `@permapress/reader-ui`

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

The app that renders post, publication, identity and portfolio pages, the directories, `/@{handle}`,
`/media` and share images lived in `apps/site` as `@permapress/site`. Its components lived in
`packages/reader` as `@permapress/reader`. "Site" read as the PermaPress website, which the app also
serves today (the homepage and the other marketing pages, [0311](./0311-marketing-has-its-own-design.md)),
and the component package took the name that fits the app. The app is a reader of Seed content in
Imprint, and nothing in it depends on being PermaPress's own website.

Neither package is on npm, so the names cost nothing to change.

## Decision

- The app is **the Reader**: folder `apps/reader`, package `@permapress/reader-app`, private and
  never published.
- Its components are `packages/reader-ui`, package `@permapress/reader-ui`.
- `@permapress/reader` is left unused, so an import of the old name fails to resolve instead of
  finding another package.
- "Site" names neither. Root scripts are `dev:reader`, `build:reader`, `check:reader-ssr`,
  `smoke:reader`, `test:reader-*` and `test:reader-lib`.
- `scripts/deploy-vercel` takes `reader` (with `site` as the old name for a while) and sets the
  build's Root Directory to the folder the tree it deploys has: `apps/reader`, else `apps/site`.
- Older decision records, handoffs and prototypes keep the paths they were written with.

## Alternatives

- **`@permapress/reader` for the app and `@permapress/reader-ui` for the components.** Reusing the
  old component name for another package would let a missed import resolve to the wrong one.
- **Keep `apps/site` and rename only the package.** The folder name is what most docs and commands
  cite, so it would keep the confusion.

## Consequences

- One Vercel project builds both staging and production, and its Root Directory is one setting.
  Taking the folder from the tree lets a production build of a commit from before the rename and a
  staging build from after it run from the same project.
- `apps/reader/theme-version.mjs` hashes its inputs' paths, so the theme version changes once and
  share-image URLs ([0206](./0206-share-images-render-on-request.md)) move with it. The
  route answers an old theme version with a redirect to the current URL.
- Branches with long-running work on `apps/site` see the move when they merge `staging`; git follows
  the rename.
