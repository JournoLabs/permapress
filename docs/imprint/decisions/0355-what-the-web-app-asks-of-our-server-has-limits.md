# 0355 — What the web app asks of our server has limits, by wallet and by visitor's address

- **Status** — Proposed
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — [0235](./0235-web-bring-in-fetches-through-permapress-api-signed-in.md)'s limit of 600
  an hour per IP; the rest of it stands

## Context

[0354](./0354-publishing-has-a-monthly-upload-allowance.md) limits what an author can upload. Other calls
cost the server time rather than storage: reading a page for Bring-in or a portfolio, signing in, and
Arweave reads through our gateway. 0235's limit per IP was set high because the API saw Vercel's
address for everyone on the web app.

## Decision

- **The API knows the visitor's address.** The web app's proxy function sends it, with a shared secret
  that shows the function wrote it. The API uses the address to count requests and never stores it
  beyond the hour a limit covers.
- **These calls have limits:**

| | Per wallet | Per address | Everyone |
| --- | --- | --- | --- |
| Bring-in's page fetch | 60 an hour | 120 an hour | 3000 an hour, shared with the row below |
| Portfolio lookups and *Change image* | 60 an hour | 120 an hour | as above |
| Sign-in, two calls each time | none | 60 an hour | none |
| The handle check | 120 an hour | 240 an hour | none |
| Our Arweave gateway | none | 20 a second, 100 at once | none |

- **Past a limit, Bring-in says** *Too many requests. Try again later.*
- **Signed out on the web, Arweave reads go to the public gateways.** Ours comes first only for someone
  who may have published in the last few minutes, because it serves an upload before the public ones do.
  While a session may still be restored, the visitor counts as signed in. Desktop is unchanged.
- **A browser keeps what it read from our gateway.** An Arweave id's bytes never change.

## Alternatives

- **Limits per wallet alone.** Refused: connecting a wallet costs nothing, and signing in comes before
  there is one.
- **Signed-out reads from our gateway too.** Refused: the public gateways hold the same bytes once an
  upload settles.
- **20 at once through the gateway.** Refused: a post with more images than that would have some refused,
  and they stay broken until a reload.

## Consequences

- People behind one address, an office or a school, share its limits.
- Someone signed out who opens a post in its first minutes may see its body late.
- The API counts an IPv6 visitor by their /64, the block one connection is given.
- The Reader reads from our gateway on its own server, so the gateway counts all its readers as few
  addresses. Past the limit it reads the public gateways, which may not have a new upload yet.
