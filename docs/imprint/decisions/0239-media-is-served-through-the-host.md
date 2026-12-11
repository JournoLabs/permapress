# 0239 — Public pages name media by the host's `/media/{tx}`, which redirects to a gateway that has it

- **Status** — Proposed
- **Date** — 2026-10-22, revised 2026-10-27 for Seed 0.7.12 and its ADR 0025, and 2026-10-29 for
  0.7.13’s default gateways
- **Argued in** — no study — decided in review (broken images on the public tier)
- **Supersedes** — the reader-facing URL in `@permapress/imprint`'s `mediaUrl`, which named
  `https://arweave.net/{tx}` for every image and was never recorded

## Context

Every image on a public post, publication, identity or portfolio page points at
`https://arweave.net/{tx}`. Three things break that link, and the reader sees a broken image for
all three:

- **The upload hasn't settled.** Our gateway serves a data item as soon as it accepts it. The
  public gateways return 404 until its bundle reaches L1 and they index it. That window is when the
  author is looking at the page they published.
- **arweave.net is down.**
- **arweave.net doesn't answer for this reader's network.**

The pages are rendered on the server, so there is no script on the image to try somewhere else.
The authoring app already has the answer: `SeedImage` walks `getArweaveReadBaseUrls()` on each
`<img>` error, our gateway first. The public tier has nothing like it.

Seed 0.7.12 (its ADR 0025) moves the Arweave links in a hydrated body onto the reader's first read
gateway and fetches the body itself across the read gateways. That makes the body's links name one
working host when the site renders, but it still picks one host per link, from where the site runs.
Its load failover (`attachArweaveLoadFailover`) is a React helper for SDK readers in the browser;
the public pages ship no SDK to the browser, and `og:image` is fetched by crawlers that run no
script.

Arweave bytes are content-addressed, so the same transaction id names the same bytes on every
gateway. Which gateway serves them is a delivery choice, not a fact about the record.

## Decision

**Reader-facing media on the public tier is named `/media/{tx}` on the host. The route finds a
gateway that has the transaction and redirects to it.**

**Order.** The SDK's read list, `getArweaveReadBaseUrls()`, with our gateway registered first:

1. Our gateway's HTTPS read base, `SEED_GATEWAY_READ_URL` (for example
   `https://api.permapress.xyz/api/seed-gateway`), registered with
   `setPreferredArweaveReadBaseUrls`. Unset, it is skipped. It is the HTTP side of our Hyper
   tunnel; a browser cannot speak Hyper and the site does not need to.
2. The public gateways: arweave.net (Query's `arweaveDomain`), then the SDK's defaults
   (zigza.xyz, ar.seedprotocol.io since 0.7.13, which dropped permagate.io), or
   `ARWEAVE_READ_GATEWAYS` when set. ar.seedprotocol.io is last, so it costs a request only when
   the others don't have the bytes.

Registering ours with the SDK, rather than keeping a list beside it, means Query fetches post
bodies from our gateway first too, so a body that hasn't settled renders, and moves the body's
links onto our gateway, where the next rule finds them.

**Probe.** One gateway at a time, `GET {base}/raw/{tx}` with a 3 second timeout. The body is
cancelled once the headers arrive. 2xx is *found*, 404 is *missing*, anything else or a timeout is
*failed*. Failures feed the SDK's gateway circuit breaker, so a gateway that is down is skipped
for its cooldown instead of costing three seconds on every image.

**Answers.**

| Outcome | Status | Cache-Control |
| --- | --- | --- |
| A gateway has it | 302 to `{base}/raw/{tx}` | `public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400` |
| Every gateway answered 404 | 404 | `negativeCacheHeaders()` (120 s) |
| No gateway has it and at least one failed | 504 | `public, s-maxage=15` |
| Not a 43-character transaction id | 404 | `negativeCacheHeaders()` |

**A redirect, never the bytes.** The host does not proxy media. It never serves bytes under its
own origin, so it cannot be made to host whatever an Arweave id names, and Unpublish
([0085](./0085-publish-unpublish.md)) still means what it says: the page leaves the host; the bytes
were never on it. Redirect targets come only from the list above, so the route is not an open
redirect.

**The reader's own network.** The probe runs where the site runs, not where the reader is, so it
cannot see that arweave.net is unreachable from one reader's network. `PublicLayout` carries an
inline script that listens, in the capture phase, for load errors on `img`, `video`, `audio` and
`source`, as Seed's `attachArweaveLoadFailover` does. Each `/media/{tx}` URL in the element's `src`
or `srcset` becomes `/media/{tx}?attempt=1`, then `attempt=2`, and so on, up to 8; a `<source>`'s
media element is reloaded, and an image in a `<picture>` bumps its sources too, since their failure
is reported on the image. `attempt=n` skips the first *n* gateways that have the transaction and
redirects to the next. A distinct URL also gets past a cached redirect to a gateway that has gone
down since.

**What is rewritten.** On the site, `mediaUrl` returns `/media/{tx}` when it can find a
transaction id: a bare id, an expanded image seed's `storageTransactionId`, or a link to a whole
transaction. A link is what the SDK's `parseArweaveTransactionLink` accepts (`ar://{tx}`,
`/raw/{tx}` on any host, `/{tx}` on a known or configured gateway) with nothing after the id, plus
`{read base}/{tx}`, which Query produces and the SDK doesn't yet parse
("Bug: a `/{id}` link re-hosted onto a read base with a path prefix no longer parses"). The sanitizer rewrites `src`, `srcset`
and `href` in post bodies the same way, so sealed bodies are served through the route without
changing the record, and a body link Query moved onto our gateway never names our API host on a
public page. A link with a path, query or hash after the id stays where Query put it. Other URLs
are left as they are.

**What is not.**

- **The record panel's content link** stays `https://arweave.net/{tx}`. It is there so a reader can
  check the record on a host that isn't ours.
- **The authoring app.** `mediaUrl` keeps returning gateway URLs where no media route is
  configured. The app has `SeedImage` and its own read gateway policy.
- **What is uploaded or attested.** Published content keeps naming the public gateway
  (`getPublicArweaveRawUrl`). The rewrite happens at render.

**Caching.** The redirect is cached for an hour. Its target is a gateway that had the bytes, and
the bytes for an id never change, so an hour-old answer is wrong only if that gateway has gone down
since, and then the reader's `attempt` retry asks a different URL. A 404 is cached as briefly as
any other miss, because a just-accepted upload reaches our gateway in seconds.

## Alternatives

- **Proxy the bytes through the site.** Rejected: the host would serve arbitrary Arweave content
  under its origin, Unpublish would have to reach a media cache, and every image byte would cross
  a Vercel function.
- **Public gateways first, ours last.** Faster to move image traffic off our gateway once uploads
  settle, but a just-published image would wait out arweave.net's 404 before reaching the gateway
  that has it, and when arweave.net is down every image would wait out its timeout. Ours first
  means our gateway carries image traffic for as long as it keeps the bytes; see Consequences.
- **Probe every gateway in parallel.** Fewer seconds in the worst case, but six requests per image
  per cache miss, most of them thrown away. Sequential with a circuit breaker costs one request
  when the first gateway is up.
- **Only the client-side retry, no route.** Covers a reader's network, but the server-rendered
  `src` would still be one gateway, and so would `og:image`, which a crawler fetches without
  running scripts.
- **Write our gateway's URL into the record.** Rejected: a record must not depend on our host
  outliving it.

## Consequences

- `apps/site` gains `src/pages/media/[tx].ts` and a probe in `src/lib/mediaGateways.ts`, and
  depends on `@seedprotocol/arweave` directly, at the same version as the other Seed packages.
  The probe is ours, not the SDK's `fetchArweaveRawFromBaseUrl`, because the route has to tell a
  404 from a failure.
- `@permapress/imprint` gains `configureMediaRoute`, which takes the site's link parser, so Imprint
  doesn't depend on `@seedprotocol/arweave`. The site calls it once per isolate. Until it does,
  `mediaUrl` behaves as before.
- `SEED_GATEWAY_READ_URL` must be set per environment (staging and production name different API
  hosts). Unset, the route still works through the public gateways but cannot serve an upload that
  hasn't settled.
- Our gateway serves image bytes for public readers, not only for authors. Whether it keeps
  serving them after they settle on L1 is a capacity question for `permapress-api`. If it becomes
  one, the order changes in a new decision, not the route.
- Share cards ([0206](./0206-share-images-render-on-request.md)) read media on the server, so the
  card resolves `/media/{tx}` through the same probe instead of fetching a relative URL.
- `mediaUrl` and the sanitizer are Imprint inputs, so the theme version changes and every render
  key with it.
- `og:image` on a post page becomes `https://{host}/media/{tx}`. Crawlers follow the 302.
