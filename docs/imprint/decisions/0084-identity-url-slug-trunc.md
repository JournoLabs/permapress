# 0084 — Identity public URL uses slug and trunc; uid remains canonical

- **Status** — Accepted; the `/@{handle}` clause superseded by [0281](./0281-a-handle-is-a-short-address-the-account-holds.md)
- **Date** — 2026-09-03
- **Argued in** — no study — decided in review (raised in study 12 §03, §06)
- **Supersedes** — [0065](./0065-identity-url-is-the-uid.md)

## Context

[0065](./0065-identity-url-is-the-uid.md) put the public identity at `/identities/{seedUid}` and
refused a local slug so the URL would not invent a second unprovable identifier. An ENS / domain
handle stayed open as the only portable alias.

Identity now has a `slug` field in `seedSchema.json`, same as Publication and Post.
[0083](./0083-slug-and-uid-trunc.md) already pairs slug with a truncated seed uid for disambiguation.
That removes 0065’s reason to refuse a local slug: the trunc *is* the proof fragment, and the full
uid remains an alias.

0065’s deeper point still holds: a portable cross-product handle (ENS) is not the same as a host
slug, and must not be faked in the head.

## Decision

**The preferred public route is `permapress.xyz/identities/{slug}-{trunc}`**, with `trunc` as in
[0083](./0083-slug-and-uid-trunc.md).

**`permapress.xyz/identities/{seedUid}` (full uid) remains valid forever** and resolves to the same
page. When a portable handle exists, `permapress.xyz/@{handle}` is a further alias; the uid URL never
stops working.

Until a portable handle exists, do not draw `@handle` under the name, and do not put a truncated uid
in that head position. The fact line may still link the full uid to EAS in Plex Mono.

Do not treat Identity `slug` as an ENS. Open question #13 remains for a portable handle only.

## Alternatives

- **Keep uid-only paths** (0065 as written). Rejected: schema now has slug; publications and posts
  already use slug-trunc; identities would be the odd namespace out.
- **Handle as the only URL** (Twitter). Still rejected: renames break every byline.
- **`/@{slug}-{trunc}` as the only form.** Deferred: `/identities/…` matches the host directories
  ([0063](./0063-wordmark-owns-host-pages.md), [0066](./0066-public-identity-list.md)). A leading `@`
  alias may be added later without replacing this path.

## Consequences

- [0065](./0065-identity-url-is-the-uid.md) is superseded. What survives is restated above (uid
  canonical, portable handle as alias, no fake `@handle` in the head).
- Open question #13 is rewritten: local slug shipped; ENS / domain handle still open.
- Graph routes stay `/identities/{id}/following` and `/followers` ([0064](./0064-follow-is-an-attestation.md));
  `{id}` may be slug-trunc or full uid, same resolver.
