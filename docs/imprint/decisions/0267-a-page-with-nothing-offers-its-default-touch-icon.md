# 0267 — When a clip's page and home page offer nothing, *Change image* tries the host's `/apple-touch-icon.png`

- **Status** — Accepted
- **Date** — 2026-11-02
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0266](./0266-a-clips-image-is-picked-from-its-page.md), [0210](./0210-a-page-you-visit-is-a-site.md)

## Context

seedprotocol.io, added as a clip on 2026-11-02, offered nothing under *Change image*. Its HTML is a
907-byte single-page-app shell: an empty `<div id="root">`, no `og:image`, no `<img>`, a
`rel="icon"` SVG, and a web manifest whose one icon is that SVG with `"sizes": "any"`. The picker
reads HTML without running scripts, an SVG has no pixel size to check against 0210's 64px floor, and
the clip is the host's root, so 0266's home-page search doesn't run.

The host does serve a 180 × 180 PNG at `/apple-touch-icon.png`. When a page names no touch icon,
Safari looks for one at that path in the site's root, so sites put one there without linking it.

## Decision

**When a clip's page offers no candidate, and its host's home page offers none either (or the clip
is the home page), *Change image* fetches `{origin}/apple-touch-icon.png` and offers it if it passes
0266's icon rules: an image, square, 64px or more, within the file limit.**

- **One path.** `/apple-touch-icon-precomposed.png`, `/apple-touch-icon-180x180.png` and
  `/favicon.ico` are not tried.
- **It is an icon candidate.** On a host's root page its source is `apple-touch-icon`. On a deeper
  page its source is *home page*, as 0266 labels anything taken from the host rather than the page.
- **Only on request.** The add run's probe (0197, 0210) does not fetch it; rows still arrive with
  the `og:image`, else a named icon, else initials.

## Alternatives

- **Rasterize an SVG icon declared `sizes="any"`.** Not refused, not decided: it reaches sites that
  ship only an SVG, but it needs a renderer in the API, and an SVG drawn at 512px is the API's
  drawing, not the site's file. The picker offers files the site serves.
- **Run the page's scripts** in a headless browser to see what the app renders. Refused here for
  the same reason 0210 deferred automatic screenshots: a browser in the fetcher is its own record.
- **Try every conventional path** (precomposed, sized names, `favicon.ico`). Refused: each is one
  more fetch on every empty press, and a favicon is almost always under 64px.
- **Probe the path while adding, too.** Not decided. It would give the card an icon without a press,
  at one fetch per link with no image. It belongs with the add run's own rules in 0210.

## Consequences

- `portfolio_image_candidates` in `permapress-api` gains one fetch, only on presses that would
  otherwise return no candidates.
- The app does not change: the candidate's source is one it already labels.
- A host that serves its single-page app for every path returns HTML at that address. It isn't an
  image, so nothing is offered, as before.
