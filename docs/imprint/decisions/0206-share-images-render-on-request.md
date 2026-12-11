# 0206 — Share images are rendered on request by the site, keyed like the page

- **Status** — Accepted
- **Date** — 2026-10-16
- **Argued in** — no study — decided in review
- **Supersedes** — the publication and identity branches of `apps/site/src/lib/socialMeta.ts`
  (`0cf1326`, never recorded), which share the raw cover photograph, else the logo or portrait as a
  small card, else the host's `og.png`. Post pages are not changed.

## Context

Link previews on Facebook, X, Slack and iMessage read the page's `og:image`, and none of them
accept SVG. Since [0204](./0204-banner-styles-differ-by-kind.md) the publication and identity heads
draw their banner as SVG, so a shared link shows none of it. Today a publication with no photograph
or logo shares the host card, which says PermaPress and nothing about the title.

The first proposal was to render the image in the authoring app whenever the owner changed banner
style, after a 5–10 minute debounce. Two facts rule that out:

- Picking a style is not public. Under [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md),
  like any field, it is public at the next Publish. A share image belongs to a sealed version, not
  to the state of the picker.
- A version can be sealed by another Seed client. A hook in our app, or a debounce in our editor,
  never runs for it. AGENTS.md: push is a latency optimisation; pull is the correctness guarantee.

## Decision

**The share image for a publication or identity page is rendered by `apps/site` on the first
request for it, from the sealed head, with the same typesetting as the page.**

**Where.** An Astro endpoint in `apps/site`. The site already reads the head through
`@seedprotocol/query` ([0082](./0082-public-reads-via-query.md)), bundles the band renderer in
`@permapress/imprint`, and owns the render key. 0204 makes the banner's drawing part of Imprint's
typesetting, so the image is drawn by the code that draws the page. Not the authoring app, which
would upload bytes a client produced and would miss versions sealed elsewhere. Not
`permapress-api`, which would need a JavaScript runtime or a second implementation of every style.

**The URL names everything that decides the bytes.**

```
/og/{theme version}/publications/{slug}-{trunc}/{head version uid}.png
/og/{theme version}/identities/{slug}-{trunc}/{head version uid}.png
```

That is the render key of [0136](./0136-render-key-includes-the-publication.md) for a head page:
theme version, and the attested version that supplies the head. Chain id is the host's, as
[0156](./0156-cache-keys-name-the-chain.md) allows: routes don't carry it, and a deploy replaces the
CDN cache. The page's `og:image` always names its current head, so a new Publish or a typesetting
deploy changes the URL and nothing needs purging.

**What the endpoint does.**

1. Resolve `{slug}-{trunc}` as the page does, and read the head.
2. Seed revoked or unknown: 404 with `negativeCacheHeaders()`, as the page does
   ([0081](./0081-revoked-is-host-404.md)).
3. Head version is not the one in the URL: 302 to the current head's URL, with the negative cache
   lifetime. A crawler holding a page rendered moments before a Publish still gets a card.
4. Otherwise render and return the PNG.

**Caching, and Unpublish.** `public, s-maxage=300, stale-while-revalidate=86400`. The rendered PNG
of a version never changes, but whether the host may still serve it does. With a five-minute CDN
lifetime, after Unpublish the CDN serves the card at most once more past five minutes, and the
background revalidation then gets the 404 and replaces it. The page itself uses 15 seconds; an
image is more expensive to render, and five minutes caps re-rendering a popular card at twelve
times an hour. When 0049's stored render cache is built, the PNG is stored under its key and kept,
and only the liveness check revalidates.

Unpublish cannot reach copies the platforms already fetched. Facebook, X and Slack keep their own
copy of a preview. That is the asterisk [0085](./0085-publish-unpublish.md)'s confirm already
states, *A copy of the record remains on the network*, and needs no new copy.

**The card.** 1200 × 630 PNG, the size Facebook recommends for link previews. It is the head as the page draws it,
recomposed for the shape:

- **Banner** across the top, 1200 × 300. The seed's `coverImage` when it has one, cropped at its
  focal point ([0072](./0072-banner-keeps-source-and-focal-point.md); centre until `coverFocal`
  exists). Otherwise the band renderer at the sealed `bannerStyle`, which today is always Tint
  (0203), drawn on a 1200 × 300 frame with the calm lower edge.
- **Mark** overlapping the banner's lower edge by half, 64px from the left: the publication mark at
  112px with 28px radius, or the identity portrait at 160px, each with the paper ring, from the same
  sources as the page (logo or accent and initial; portrait or `identityColor` and initial).
- **Name** in Geist 800 at 64px, one line, ellipsed.
- **Description or bio** in Geist 400 at 30px, `--ink-2`, at most two lines, ellipsed.
- **Address** bottom left in Geist Mono at 24px, `--ink-3`: the page's host and path, as printed in
  the head's facts.
- **The PermaPress wordmark** bottom right at 28px letterform height, `--ink`
  ([0053](./0053-wordmark-is-type.md)).
- **No seal.** Blue means there is a record and you can check it. Nobody can check anything from an
  image on another site, so the seal stays on the page.
- **No numbers.** No post count, no member faces. The card states what the record states.

`og:image:width` and `og:image:height` are set to 1200 and 630, `og:image:type` to `image/png`,
`og:image:alt` to the name, and `twitter:card` to `summary_large_image`.

**Warming is optional.** After a Publish, the authoring app may request the new image URL once so
the first person who shares the link does not wait for the render. Nothing depends on it.

## Alternatives

- **Render in the authoring app after a debounce.** Refused: picking is not public, a debounce
  races the owner closing the tab, and versions sealed by other Seed clients never get an image.
- **Render in `permapress-api`.** Refused: Django, so it would need a Node sidecar or a second
  implementation of all twelve styles, which would drift from the page.
- **Render on Publish only, store the file, no request path.** Refused: misses other clients'
  versions, and a typesetting deploy would leave every stored image stale until someone republished.
- **Keep sharing the raw cover photograph.** Refused: the photograph says nothing about whose page
  it is, its shape is whatever the author uploaded, and most heads have none, so they fall through
  to the host card.
- **Cache the image as immutable at the CDN.** Refused: the URL is fetchable directly, so after
  Unpublish an immutable copy would be served for a year. Pages avoid this because only the pointer
  is fetched by URL; an image cannot.
- **SVG `og:image`.** Not supported by the platforms that matter.

## Consequences

- `apps/site` gains the `/og/…` endpoint and an SVG-to-PNG step. `@vercel/og` (Satori and resvg) or
  `@resvg/resvg-js` both run on Vercel's Node runtime. The Geist and Geist Mono font files must be
  bundled with the function, and `bun run check:site-ssr` must cover the route.
- The band renderer takes a frame height, so a style can be drawn on 1200 × 300 as well as
  1200 × 160. Fractal styles are drawn on the taller frame, not stretched.
- `socialMetaForPublication` and `socialMetaForIdentity` return the `/og/…` URL with its size and
  type in every case. `socialMetaForPost` is unchanged.
- Render time and PNG size are not measured yet. The build measures both for all thirteen styles
  and both kinds, and reports any card above 1 MB.
- Post pages are not in scope. If they get a composed card later, it is the same endpoint keyed by
  0136's full render key, with the masthead version included.
