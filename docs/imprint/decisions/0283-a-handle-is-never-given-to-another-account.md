# 0283 — A handle is lowercase letters, numbers and hyphens, and is never given to another account

- **Status** — Accepted; the never-freed rule narrowed by [0306](./0306-a-superuser-can-delete-a-handle.md) (a Django superuser can delete a handle)
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0281](./0281-a-handle-is-a-short-address-the-account-holds.md)

## Context

Handles on other products went wrong at the edges. A rename on Twitter broke every link to the
account. Twitter’s plans to free inactive handles drew an outcry in 2019 and again in 2023 over the
accounts of people who had died. GitHub retires renamed namespaces and attackers still took them
over to receive traffic meant for the old owner. Bluesky found impersonators of nearly half its top
accounts. For a journalism product, someone holding a reporter’s former handle and receiving every
old link to it is the worst of these.

## Decision

**A handle is 3 to 30 characters of `a–z`, `0–9` and `-`. Once claimed it belongs to that account
for good: it can’t be renamed, transferred, sold or given to anyone else, including after it is
retired or Premium ends ([0284](./0284-a-retired-handle-keeps-its-page-for-a-year.md)).**

- **Shape:** no leading, trailing or doubled hyphen. A handle can’t end in `-` and 8 hex characters,
  so it never looks like a `{slug}-{trunc}` address. The rules fit a WebFinger `acct:` handle, so a
  fediverse address stays possible later.
- **Typing:** the field lowercases as you type. Anything else is a sentence under the field
  (*Letters, numbers and hyphens only.*), never a silent change: the address on screen is the claim
  ([0075](./0075-address-is-public-path.md)).
- **Answers:** *Available.* in ink, never green (principle 12). *Taken.* and nothing more, so
  nobody learns which account holds a handle. *This handle isn’t available.* for a reserved handle, with
  *ask support* opening a request with the handle filled in.
- **Reserved:** every first path segment the host uses or may use (`about`, `pricing`, `support`,
  `settings`, `api`, `login`, `billing`, `network`, `read`, `publications`, `identities`, `posts`,
  `portfolios`, `media`, `og`, `www`), `permapress` and lookalikes of it, and handles support sets
  aside for trademark and impersonation claims. The list lives in permapress-api.
- **No rename.** To change a handle, retire it and claim another.
- **Disputes:** the support request is the only path. Support may reserve a handle for its rightful
  holder. Support never moves a claimed handle from one account to another without the holder’s
  agreement.

## Alternatives

- **Release handles after a lapse or a retire.** Rejected for the reasons in Context.
- **Allow Unicode.** Rejected: lookalike characters make impersonation cheap, and the rules for
  telling them apart are a project of their own.
- **Say who holds a taken handle.** Rejected: it maps handles to wallets for anyone who asks.
- **Rename in place.** Rejected: the old handle would have to keep working, which is a retire anyway.

## Consequences

- The namespace only shrinks. That is the price of never sending one person’s old links to another.
- Support needs a written policy for trademark and impersonation requests before handles ship.
