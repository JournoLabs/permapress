# 0281 — A handle is a short address an account holds. It opens one of its own pages and is never the record

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — [0084](./0084-identity-url-slug-trunc.md)’s `/@{handle}` clause. Narrows
  [0083](./0083-slug-and-uid-trunc.md)’s consequence *Engineering must not invent a second pointer
  store that trusts slug without trunc.*

## Context

Every public path carries a truncated seed uid ([0083](./0083-slug-and-uid-trunc.md)):
`permapress.xyz/portfolios/kaxline-dc853e28`. 0083 rejected slug-only paths because an exclusive
slug needs a registry, and a registry fights an open network where anyone can seal `the-ledger`.
That reasoning holds for the record. It doesn’t rule out a host offering its own short address on
top, as long as the address never stands in for the record.

[0065](./0065-identity-url-is-the-uid.md) and [0084](./0084-identity-url-slug-trunc.md) set aside
`permapress.xyz/@{handle}` for a portable handle (ENS or a domain) that nobody has built. This record
gives `/@` to handles the host holds instead; the portable kind is question 13. The `@`
prefix is the one readers recognise as an account (Medium, Mastodon, Threads, TikTok, and YouTube
since 2022). Bare root handles were considered and rejected below.

## Decision

**A handle is a host address of the form `permapress.xyz/@{handle}`. An account holds it, and it opens
one page the account chooses. PermaPress keeps the handle in its own database. It is never sealed,
never the canonical address and never printed in a page’s public head.**

- **What it can open:** an identity, publication or portfolio whose seed the account’s wallet
  attested, and only while that seed has a page on the host. The API checks the attester on every
  change; the picker lists only those pages ([0285](./0285-handles-live-in-settings-and-on-the-page.md)).
- **It points at the seed, not the path.** A handle stores a seed uid. A new slug, a new version or the
  move of publications under `/publications` changes nothing.
- **Serving:** `/@{handle}` renders the page it opens with a 200. It doesn’t redirect. The page’s
  `<link rel="canonical">`, JSON-LD `@id` and `cite-as` stay the `{slug}-{trunc}` address, so
  pointing a handle elsewhere or a lapse never changes what search engines and citations hold.
- **A page that went away:** when the seed is unpublished or revoked, `/@{handle}` is a host 404,
  like the page’s own address ([0081](./0081-revoked-is-host-404.md)).
- **Caching (Phase 1):** a handle’s page is URL-keyed like any record page, with 15 s `s-maxage`
  and one stale serve, and its 404 gets 120 s. A change of target reaches readers within that. In
  [0049](./0049-pull-revalidation.md)’s target the handle is a pointer, revalidated like the
  slug-trunc pointer, and its key leads with the chain id ([0156](./0156-cache-keys-name-the-chain.md)).
- **Per environment:** staging and production hold separate handles, like Auto-publish grants
  ([0173](./0173-auto-publish-grants-are-per-environment.md)).
- **Not in the head, not blue:** the public head doesn’t draw `@handle` under a person’s name, so
  readers don’t take a bought address for a verified identity. A handle is not a record and is never
  `--seal` (principle 08).
- **0083’s pointer-store rule now reads:** no pointer store may trust a slug without its trunc. A
  handle is not a slug: it is unique on the host, held by an account and resolved to a seed uid.

## Alternatives

- **Bare handles at the root (`permapress.xyz/kaxline`).** Rejected. Every future product route
  would have to be reserved before a subscriber took it, or taken back from someone who paid. A
  stranger’s `/support` or `/billing` reads as the product’s own page.
- **Another prefix.** `~` reads as an old-web home folder, `+` died with Google+, `$` reads as
  money, and `#` is a URL fragment. Prefix words like Reddit’s `u/` only earn their length when
  people and titles must be told apart in the URL, and here the page does that.
- **Redirect `/@{handle}` to the slug-trunc address.** Simpler to cache, but the address bar loses
  the short form the author paid for. The canonical link already keeps search stable.
- **Make the handle canonical.** Rejected: a lapse or a repoint would move every citation.
- **Wait for a portable handle (open question 13).** It doesn’t give a short host address, and
  nothing in the product resolves ENS or domains today. It stays open, and needs a form other than
  `/@` (question 13).

## Consequences

- permapress-api gains a handle table (handle, wallet, target seed uid, extra or included, retired at)
  and endpoints to check, claim, point and retire, all keyed to the billing wallet.
- `apps/site` gains `/@[handle]`, its first runtime read of permapress-api. It must fail closed to a
  404 when the API is down, which is the opposite of principle 33’s fail-open: a handle with no
  answer has no page to show.
- Principle 89 states the rule. Open question 13 is rewritten.
- The Seed SDK is unaffected.
