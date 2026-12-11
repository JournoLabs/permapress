# 0226 — Code nothing imports is deleted; git history is the archive

- **Status** — Accepted
- **Date** — 2026-10-26
- **Argued in** — no study — decided in review
- **Supersedes** — [0097](./0097-more-opens-a-menu.md)'s *`SidePanel` remains in the tree,
  unmounted*, its refused alternative *Delete SidePanel*, and its consequence *Remounting it is how
  you return to the old direction*; [0098](./0098-post-details-is-a-guest.md)'s consequence
  *`SidePanel` stays unused*

## Context

Three bodies of code were kept on purpose after nothing used them, and each now costs more than it
saves.

- **`packages/app/src/quarantine/network`.** The in-app Network reader, shelved in `0e5a11c`
  (2026-09-04). It is not routed, nothing outside the folder imports it, and `tsconfig.json` and
  `.eslintrc.cjs` exclude it. It no longer type-checks: `NetworkIdentityPage` imports
  `components/Identity/IdentityHeader`, which `2261172` (2026-10-22) deleted. Its README keeps it
  as a source to copy from when building the public directories. Those shipped in `apps/site`,
  reading through `@seedprotocol/query` ([0082](./0082-public-reads-via-query.md)), and
  [0186](./0186-a-banner-comes-from-the-seed.md) says the reader is not re-mounted as it is. Since
  shelving, four commits edited quarantined files to keep them in step with live changes.
- **The SidePanel chain.** `SidePanel`, `SidePanelContent`, `PostSidePanelPublishScope`,
  `PublishActivity`, `PublishSteps`, `PublishStep`, `PostEditForm` and `PostEditFormButtons`.
  Nothing imports `SidePanel`; every other file in the chain is imported only from inside it.
  0097 kept it so the side-panel direction could be restored "without archaeology"; 0098 refused
  that remount. `PostEditFormButtons` carries its own copy of the post publish wiring, which has
  drifted from `PostEditPage` (ownership through `useCanPublishItem`, its own error copy, a
  `DeployModal`).
- **`apps/billing-api` and `apps/seed-gateway-proxy`.** `../permapress-api` replaced both. Its
  Django billing app has served the same routes since 2026-09-08 (`390b842` there; `54f8894` here
  routed the SPA to it), and nothing in the app, CI or the dev scripts reaches the Bun service. The
  API's `services/seed-gateway-proxy` is the maintained Path B proxy; this repo's copy is older,
  sends no CORS headers, and the app never targets it by default.

## Decision

**Code nothing imports, routes or runs is deleted. Git history is the archive.** No folder,
README or comment keeps unused code "for reference".

- `packages/app/src/quarantine/` goes, with its `tsconfig.json` and `.eslintrc.cjs` entries and the
  live-folder code only it used.
- The eight files of the SidePanel chain go. Restoring the side-panel direction means reading them
  from the last commit that has them (the parent of the commit that deletes them), not remounting
  a copy kept in the tree.
- `apps/billing-api` and `apps/seed-gateway-proxy` go, with their root scripts and the AGENTS.md
  rows. The gitignored `apps/billing-api/.env` and `data/billing.sqlite` are moved out first and kept
  locally, uncommitted.

## Alternatives

- **Keep them, as 0097 did for SidePanel.** Refused: kept code rots (quarantine stopped compiling
  without anyone noticing), drifts (`PostEditFormButtons`), and is read as live by people and
  agents searching the tree. Git keeps every version at no cost.
- **Keep quarantine and repair it.** Refused: nothing asks for an in-app reader, and the public
  directories it was kept for exist.
- **Keep the Bun services as a parity reference.** Refused: permapress-api is the reference, and a
  second copy of the gateway proxy is kept in step by hand.

## Consequences

- With all three removed at `c17c1b2`, the type-check, the web and site builds and every `test:*`
  script pass as on the unchanged tree.
- 0097's head slot and menu, and 0098's Details guest, are unchanged. Details is still not a
  remount of the old toolbox.
- [0186](./0186-a-banner-comes-from-the-seed.md)'s pointer to the quarantine README becomes
  history; its rule (the reader is not re-mounted) stands.
- `fetchText`, the desktop `fetch-text` handler and `apps/web`'s fetch-text plugin stay: Bring-in
  imports `fetchText` ([0229](./0229-web-bring-in-extracts-through-permapress-api.md)).
- Path B development without Docker runs permapress-api's proxy by hand.
- Code shelved later is deleted when it is shelved, not quarantined.
