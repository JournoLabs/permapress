# 0285 — Handles are managed in Settings › Handles and offered on the page’s head. One sheet claims and points

- **Status** — Accepted; the price labels and the without-Premium line superseded by [0303](./0303-a-handle-costs-ten-dollars-once.md)
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0281](./0281-a-handle-is-a-short-address-the-account-holds.md),
  [0202](./0202-an-item-opens-in-one-sheet.md), [0075](./0075-address-is-public-path.md)

## Context

A handle belongs to the account and is billed with Premium, so it belongs in Settings. Authors think
about addresses on the page they are editing, where the address field already sits (principle 44).
A handle lives in both places.

## Decision

**Settings › Handles lists the account’s handles and is the only place handles are retired. A page’s
manage head prints its handle under its address, or offers one. Claiming and pointing happen in one
right-hand sheet.**

- **A row** is the handle, then where it goes: a mark (circle or square, principle 03),
  `permapress.xyz/@{handle}` in mono with the host in `--ink-3`, and *Opens {page} · included* or
  *· $5 a month*. A person’s name labels two pages, so those say which: *Keith Axline’s portfolio*,
  *Keith Axline’s identity page*. The right column holds one quiet control, *Point elsewhere*
  (principle 13).
- **The sheet** ([0202](./0202-an-item-opens-in-one-sheet.md)) holds the handle and *Opens*. When
  claiming, the handle is 0075’s address field: `permapress.xyz/@` in `--ink-3`, the handle in mono, one
  hairline, focus thickening it to ink. When pointing, the handle is fixed text. *Opens* is a list of
  the account’s pages on the host, with an ink radio, the page’s kind and its own address. Pages with
  no page on the host are listed under *Not on the host yet* with *A handle can open it once it’s
  published.* and can’t be chosen (principle 15).
- **The verb** is the sheet’s one `--press` fill: *Claim*, *Claim for $5 a month*, *Subscribe and
  claim* ([0282](./0282-handles-come-with-premium.md)), or *Point here*. The line under it says what
  happens: *Readers see the change within a minute. Both addresses keep working.*
- **Claiming and pointing save on the verb and report in a toast with Undo** (principle 20,
  [0159](./0159-a-toast-reports-what-you-just-did.md)): *@kaxline now opens Field Notes. Readers see
  it within a minute.*
- **On the page’s head**, under the address field: *`permapress.xyz/@kaxline` · handle ·
  Handles in Settings* when it has one. With Premium and no handle: *Give this page a handle ·
  included with Premium* (or *· $5 a month*), which opens the sheet with this page chosen. Without
  Premium: *A handle like `permapress.xyz/@you` comes with Premium. See Handles in Settings.*
  After Premium ends, nothing.
- **Nothing is blue.** A handle is an address, not a record (principle 08).

## Alternatives

- **Handles only in Settings.** Rejected: authors look for an address on the page they edit.
- **Handles only on each page.** Rejected: the allowance, the price and retiring are account matters,
  and a handle can move between pages.
- **A switch per page, *Use my handle here*.** Rejected: a handle opens one page, so a switch on every
  page would have to turn the others off without saying so.

## Consequences

- `PortfolioEditPage`, `PublicationEditPage` and `IdentityPage` gain the line under their address.
- The sheet reuses 0202’s right-hand sheet. The page picker is new and lists by attester, not by
  local ownership.
