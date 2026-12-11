# 0229 — On web, Bring-in extracts through permapress-api; desktop keeps its fetch-text IPC

- **Status** — **Superseded by [0235](./0235-web-bring-in-fetches-through-permapress-api-signed-in.md)**
- **Date** — 2026-10-26
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Bring-in ([0080](./0080-bring-in-is-one-flow.md)) fetches the page with `fetchText`
(`packages/app/src/platform/fetch.ts`). On desktop that is the main process's `fetch-text` IPC
handler. On web it requests `/api/fetch-text`, which only the Vite dev and preview servers serve
(`apps/web/fetchTextProxyPlugin.ts`). `apps/web/api/` has no such function, and `vercel.json` keeps
`/api/*` out of the SPA rewrite, so deployed web Bring-in fails at the fetch. Keith confirmed it
fails.

permapress-api already extracts articles server-side for feed ingest and portfolio resolve:
`services/feed-ingest/src/extractArticle.js` with `fetchPage.js` and `ssrf.js`. It fetches
server-side with time limits, checks the page fetch's host on every redirect hop, and reads JSON-LD
`NewsArticle`, `BlogPosting` and array `@type`s with an `articleBody` fallback. It started as a port
of the app's `extractPageMetadata` and has moved ahead of it. It has no endpoint the app can call
to extract a URL.

Its guards need work before an app-facing endpoint exposes them. The host check matches strings
without resolving DNS, misses `[::1]` and bare Compose service names, body images follow redirects
without a per-hop check, and the size caps apply after the whole body is read. The handoff lists
each one.

## Decision

**On web, Bring-in sends the URL to permapress-api and takes back the extracted article.**
permapress-api gets an app-facing extract endpoint over feed-ingest's extractor. The handoff is
"Handoff: an extract endpoint for Bring-in on web (permapress-api)".

**Desktop keeps the `fetch-text` IPC and the app's own extraction** until the server endpoint
covers it.

## Alternatives

- **A fetch proxy on Vercel** (`apps/web/api/fetch-text`). Refused: a public function that fetches
  any URL is an open proxy and an SSRF surface, and it would keep the app's older extractor.
- **Move desktop to the server now.** Not now: the endpoint doesn't exist yet, and desktop doesn't
  depend on the missing route.

## Consequences

- Web Bring-in depends on permapress-api being up and the author being signed in to it.
- Until the endpoint ships, web Bring-in stays broken. The app-side change waits on it.
- Extraction exists twice until desktop moves: the server's for web, the app's for desktop.
- [0080](./0080-bring-in-is-one-flow.md)'s line on failure copy assumes a client `fetch(url)` and
  CORS. Neither path fetches from the page, so that copy is revisited with the app-side change.
