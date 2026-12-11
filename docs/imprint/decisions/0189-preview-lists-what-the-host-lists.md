# 0189 — Preview's archive is the host's list, read through `@seedprotocol/query` in the browser

- **Status** — Accepted
- **Date** — 2026-10-16
- **Argued in** — no study — the consequence [0188](./0188-manage-pages-offer-preview.md) deferred, unblocked by Seed 0.7.3–0.7.4
- **Supersedes** — 0188's consequence that the archive is *“the author's synced, published posts”*
  and that a post another wallet sealed into the title is missing *“until it does”*
- **Extends** — [0188](./0188-manage-pages-offer-preview.md), [0082](./0082-public-reads-via-query.md),
  [0132](./0132-inclusion-needs-both-sides.md)

## Context

0188 typeset the host's index page over the form, but built the archive from the author's own
synced items (`useItems({ addressFilter: 'owned' })`). The host lists something else: every post
the title or name has a live claim to (0132), read from EAS through `@seedprotocol/query` (0082).
So a post a co-author or another wallet sealed into the title was on the live page and missing
from the preview, and a post of the author's that the host would drop was in it.

The app could not use query until Seed 0.7.3: query bootstrapped Node EAS and Arweave clients in
the browser, which would have replaced the SDK's. 0.7.3 keeps the clients the SDK registered, and
0.7.4 throws instead of reading through a second, unconfigured copy
("Handoff: `@seedprotocol/query` inside a running SDK client").

## Decision

**Preview's archive is the host's list: the same `createListings` (`@permapress/imprint`) that
`apps/site` binds to its server query, bound in the app to `@seedprotocol/query` with
`source: 'remote'`.** `packages/app/src/helpers/hostListings.ts` is the binding.

- Remote only. The host has no local database, so Preview never reads the SDK's local source.
- Pulled at most every 30 seconds, as the app's own lists are (0164).
- While the list loads the guest's bar says *Loading posts…*; if it fails, *Posts could not be
  loaded from the network*. Both take the slot 0188's note uses, and clear when the list arrives.
- The head is still the form as it is now. Only the posts under it come from the network.

## Alternatives

- **Keep the owned-items archive.** Cheaper and offline, but it disagrees with the live page in
  exactly the cases 0132 and 0135 were written for. Rejected; that disagreement is the bug 0188
  recorded.
- **Ask `apps/site` for the list over HTTP.** One reader, but Preview would need the host to be
  deployed and reachable from the app, and the desktop app would depend on the web tier. Rejected.

## Consequences

- The app depends on `@seedprotocol/query`, pinned with every other `@seedprotocol/*` package. The
  page must hold one copy of `@seedprotocol/eas` and `@seedprotocol/arweave`; the root
  `package.json` depends on both so the Seed Vite plugin dedupes them.
- Preview needs the network for its archive. Offline, the bar says the posts could not be loaded
  and the head still previews.
- `createListings` has two callers. Filtering and order change in one place for both.
