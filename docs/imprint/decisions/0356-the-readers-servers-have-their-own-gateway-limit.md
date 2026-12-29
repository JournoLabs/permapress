# 0356 — The Reader's servers have their own limit on our gateway

- **Status** — Proposed
- **Date** — 2026-12-29
- **Argued in** — no study — decided in review
- **Supersedes** — [0355](./0355-what-the-web-app-asks-of-our-server-has-limits.md)'s last consequence,
  that the gateway counts the Reader's servers as visitors; the rest of it stands

## Context

[0355](./0355-what-the-web-app-asks-of-our-server-has-limits.md) limits what each address reads from
our Arweave gateway. The Reader reads post bodies from it on its servers, and asks it for each image
before it redirects the browser there. Those requests come from few addresses and stand for all its
readers, so a limit made for one visitor is too low for them. Past it, a post published in the last
few minutes may be missing its body or images.

## Decision

- **The Reader's servers read on a path of their own,** `/api/reader-gateway`, and show a secret to use
  it. Each address there may make 200 requests a second and have 300 open at once.
- **The path only reads.** It takes no uploads and no queries.
- **Images still count against the visitor.** `/media/{tx}` redirects the browser to the public path,
  as [0239](./0239-media-is-served-through-the-host.md) says, and no page names the Reader's.
- **Without the secret the Reader uses the public path,** as it does when the gateway refuses the one it
  has. A Reader that someone else runs needs no secret.

## Alternatives

- **No limit for the Reader's addresses.** Refused: they belong to the hosting provider, which gives
  them to its other customers too.
- **The secret in the gateway's address.** Refused: redirects and links in post bodies name that address.

## Consequences

- Someone who asks the Reader for a great many different images can still use up its limit. New images
  then fail for a while, and the ones the public gateways have still load.
- The secret has to be set in two places, and changed in both.
