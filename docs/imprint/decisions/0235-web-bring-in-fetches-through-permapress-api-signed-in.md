# 0235 — On web, Bring-in fetches the page through permapress-api, signed in; the app still extracts

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — decided in review
- **Supersedes** — [0229](./0229-web-bring-in-extracts-through-permapress-api.md)

## Context

Web Bring-in fails in production: `fetchText` requests `/api/fetch-text`, which only the Vite dev
and preview servers serve. [0229](./0229-web-bring-in-extracts-through-permapress-api.md) chose to
fix it with an extract endpoint over feed-ingest's extractor, which needed feed-ingest's URL guard
fixed first and an app-side change to take an extracted article instead of HTML. Nothing of it was
built, and Bring-in stayed broken.

0229 refused a fetch proxy because the version on the table ran on Vercel, guarded by hostname
string matches, open to anyone. Those were the problems, not where the fetch ran. A fetch on
permapress-api can be guarded properly and can require a session.

Requiring Premium would put Bring-in behind payment. Leaving it open makes the endpoint a free
fetch service for anyone, throttled only per IP, and behind Vercel every request comes from
Vercel's egress IPs.

## Decision

**On web, Bring-in fetches the page through permapress-api's `GET /api/fetch-text?url=`, and the
app extracts it as it does on desktop.** Deployed web reaches the endpoint through the Vercel
function `apps/web/api/fetch-text.ts`.

**The endpoint requires the author's billing session and nothing more.** Any wallet gets that JWT
by signing in (`POST /api/auth/login`); there is no Premium check. An author with no session is
asked to sign in when they bring in a page. One who declines sees *Sign in to bring in a page.
Nothing was saved.* and no request is made.

**The fetch connects only to public addresses.** permapress-api resolves the host, refuses it if any
address it resolves to is loopback, private, link-local, shared, reserved or multicast (IPv4-mapped
included), and opens the socket to the address it checked. Each redirect is a new connection,
checked the same way. Limits: 5 MB decoded, 20 s total, 60 requests an hour per wallet
(`FETCH_TEXT_THROTTLE_RATE`) and 600 an hour per IP as a backstop (`FETCH_TEXT_IP_THROTTLE_RATE`).

**Desktop keeps the `fetch-text` IPC.** Web with billing off has no session to send and uses the
Vite servers' proxy, as before.

## Alternatives

- **0229's extract endpoint.** Not refused, deferred. feed-ingest's extractor is ahead of the app's,
  and moving extraction to the server for web and desktop stays open. It needs a response shape the
  app doesn't take yet; this fixes the broken flow without waiting for that.
- **No sign-in, per-IP throttle only.** Refused: anyone can use it, and the per-IP limit counts
  Vercel's IPs, so one heavy user can exhaust it for everyone behind the same IP.
- **Premium only.** Refused: Bring-in is how an author starts, and it isn't premium
  ([0089](./0089-compose-elsewhere-rss-is-premium.md) makes the RSS map premium, not import).
- **A function on Vercel doing the fetch.** Refused: it would need its own address guard and its own
  session check, and permapress-api already has both.

## Consequences

- Web Bring-in depends on permapress-api and on billing being configured for the deployment.
- A first-time author signs a message before their first Bring-in. The session lasts seven days.
- The app checks a stored session's `exp` before sending it, so an expired one is cleared instead of
  drawing a 401.
- Extraction still exists once, in the app, for both web and desktop. feed-ingest's extractor stays
  separate until a later decision moves Bring-in's extraction to the server.
- The per-IP backstop still counts Vercel's IPs. Per-author limits rely on the wallet throttle.
