# 0065 — The identity URL is the seed uid; a handle is an alias

- **Status** — **Superseded by [0084](./0084-identity-url-slug-trunc.md)**
- **Date** — 2026-09-02
- **Argued in** — study 12 §03, §06
- **Supersedes** — —

## Context

There is no handle on Identity. Study 09 removed the invented ENS from the in-app rows and left the
gap (open question 13). A public page still needs a URL. Twitter makes the handle the only address,
so a rename 404s every byline that ever pointed at it. Bluesky keeps a DID that never changes and
treats the handle as an alias. njump does the same with npub and NIP-05.

A local slug invented for the URL would be a second identifier the product cannot prove, colliding
with the one it can.

## Decision

**The public route is `permapress.xyz/identities/{seedUid}`.** When a handle exists,
`permapress.xyz/@{handle}` resolves to the same page. The uid URL never stops working.

Until a handle exists, do not draw `@handle` under the name, and do not put a truncated uid in that
position. The uid stays last on the fact line, in Plex Mono, linking to EAS.

Do not add a `slug` on Identity so the URL can look like a publication's.

## Alternatives

- **Handle as the only URL** (Twitter). Rejected: renames break every byline.
- **A local slug.** Rejected: a second identifier we cannot prove.
- **Njump's identifier-as-headline.** Rejected: an npub as the largest type on the page is honest
  about the protocol and hostile to a stranger. The display name is the headline.

## Consequences

- Open question 13 is now blocking two public surfaces rather than one. This decision is the right
  poverty, and an ugly URL, until a domain handle exists.
- Confirms study 03's ranking of domain handles as the cheapest honest identifier, and study 09's
  refusal to invent `mara.eth` for texture.
