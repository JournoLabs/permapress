# 0164 — Loading never replaces content. A list says what it is waiting for on its own status line, and is empty only once nothing is still arriving

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review (a post published by Auto-publish didn’t show in
  Posts until a reload, then the list flickered empty → loading → the post)
- **Supersedes** — the shipped `ItemsListLoading` (a spinner in place of the rows) and the
  all-or-nothing `displayReady` gate on the Posts, Publications and Portfolios lists
- **Extends** — principle 47 ([0079](./0079-empty-posts-list.md)); principle 13; the pull/push
  rule in `AGENTS.md` and [0049](./0049-pull-revalidation.md)

## Context

Three faults, one cause each.

1. **A post sealed elsewhere never arrives.** The SDK syncs from EAS only when the wallet’s addresses
   change (`syncFromEasOnAddressChange`). An Auto-publish run seals on the server, so the local DB
   doesn’t see it until the next reload, and nothing in the app asks it to look.
2. **One late row hides every row.** `useItems` can surface an EAS row before its title and summary
   have hydrated. The lists waited for *every* row to be displayable (`displayReady`) and showed a
   spinner in place of the whole list until then. A single new post therefore blanked the list.
3. **The empty state fires before the sync does.** On a reload the first local query returns zero
   rows, so the empty state showed; then the address-change sync landed the post, the not-yet-hydrated
   row blanked the list, and finally the post appeared. Rows were also keyed `seedLocalId + index`,
   so inserting one at the top remounted every row beneath it.

Each list page drew its loading state slightly differently (`text-gray-500`, `mt-10`, a spinner
inside the rule or outside it), and detail pages each had their own *Loading…*.

## Decision

**Loading never replaces content that is already on the page. It says what it is waiting for, in a
place reserved for it.**

**The list status line**

- Every list page has one status line between the page header and the list’s rule. It is
  **always rendered and always 40px tall**, so a message coming or going never moves the rows. It
  takes the place of the old `mt-10` gap; nothing else changes height.
- 13px `--ink-3`, a 14px ink spinner before the words. The spinner is static under reduced motion.
  `role="status"`, `aria-live="polite"`. Never `--press`, never `--seal`: waiting is not an action
  and not a record.
- It says one thing, in this order of precedence:

  | State | Line |
  | --- | --- |
  | First load, no rows yet | *Loading posts…* |
  | Rows present but not yet displayable | *Loading 1 post…* / *Loading 3 posts…* |
  | An EAS sync is running, rows present | *Checking for new posts…* |
  | An EAS sync is running, no rows | *Checking for posts…* |
  | Nothing pending | *(empty; the line keeps its height)* |

  Other lists use their own noun (*publications*, *portfolios*, *identities*, *feeds*, *runs*).

**Rows**

- Rows that can be drawn are drawn. A row still waiting for its title is left out and counted on
  the status line, for at most 12 seconds, after which it draws regardless.
- Rows are keyed by their stable id alone, so a new row at the top never remounts the rest.
- A row that arrives after the list has settled makes room, then fades in
  ([0166](./0166-rows-make-room-then-fade-in.md)).
- A reload of a list that already has rows (Auto-publish’s `load()`) keeps the rows up.

**Empty is a fact only once nothing is arriving**

- The empty state (principle 47) shows only when the first load is done, no EAS sync is running,
  and **750 ms have passed since the last one finished**, which is how long `useItems` takes to
  refetch after the synced event. Before that, the list shows nothing under a *Checking…* line.
- An EAS sync left `in_progress` by an interrupted reload stops counting after two minutes.

**Records arrive by pull, sooner by push**

- Lists of attested records (Posts, Publications, Portfolios, Identities) **pull from EAS when the
  page opens and whenever the tab comes back into view**, at most once every 30 seconds. This is the
  correctness guarantee: it catches a version sealed by any client.
- **When the feed map page sees a run turn `sealed`, it syncs immediately.** That is the push: it
  only makes the post arrive sooner, and nothing depends on it.

**No optimistic rows.** A list never draws a record it hasn’t read. The sealed run carries a uid,
but the title, summary and image live in the attestation and on Arweave; a placeholder row would
print a post the product can’t yet show (principle 3) and then change under the author.

## Alternatives

- **Optimistically add the post on a sealed run.** Refused, above. It would also need a fake
  `IItem` inside the SDK’s query cache, which `useItems` overwrites on its next refetch anyway.
- **An app-wide event bus (`post:published`) that the Posts page listens for.** Not needed: the SDK
  already emits `EAS_SEED_DATA_SYNCED_TO_DB_EVENT`, and `useItems` already invalidates on it. The
  missing piece was asking for a sync, not hearing about one.
- **A global watcher polling every pipeline’s runs from the shell.** Deferred. It would give the push
  on every page, but needs the billing session everywhere and duplicates the pull. Revisit if the
  pull on view proves too slow.
- **Skeleton rows.** Refused. A skeleton is a picture of content that doesn’t exist yet, which reflows
  when the real row turns out to be a different height; the status line says the same thing in
  words and never moves.
- **Status line only while loading (no reserved height).** Refused: it is exactly the shift this
  record exists to remove.

## Consequences

- `components/Page/ItemsListLoading.tsx` becomes `ListStatus.tsx`, a 40px slot that takes
  `message: string | null`. Posts, Publications, Portfolios, Identities, Auto-publish and Runs use it.
- `useListItemsDisplayReady` returns `{ readyItems, pendingCount }` instead of a boolean.
- `helpers/easSync.ts`: `requestEasSync()` (shared in-flight sync, interval floor),
  `useEasPullOnView()`, and `useEasSyncInProgress()` (with the settle grace). The feed map page
  calls `requestEasSync()` when a run newly seals.
- **The same rule applies to detail and edit pages, and they don’t follow it yet.** Found while
  auditing; each is its own small change:
  - Post edit, Identity, Portfolio edit and Post manage fields show *Loading…* forever when the item
    doesn’t exist; each needs a not-found branch (Publication edit already has one).
  - The identity form’s hand-rolled spinner, TipTap’s unstyled `Loading ...`, and Activity detail’s
    `zinc-500` should all become `--ink-3` with the ellipsis character.
  - Trash shows *Trash is empty* before its live query resolves, and each trash row shows *no longer
    available* while its item is still loading.
  - Wallet account details use `text-gray-600`; the breadcrumb placeholder uses
    `text-muted-foreground`. Both become `--ink-3`.
  - `ArweaveStatusNavItem`’s pulse and `EasSyncStatusIcon` lack the reduced-motion guard. Button
    spinners use `animate-spin` without `motion-safe:`.
- `LoadingScreen` (the initializing screen, [0107](./0107-initializing-is-paper.md)) is not a list
  and keeps its `--press` spinner.
- A list may now show some rows with *Loading 1 post…* above them. That is intended: the rows on
  screen are true, and the line says what isn’t there yet.
