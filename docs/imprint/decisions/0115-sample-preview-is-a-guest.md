# 0115 — The mapped sample is previewed as a full-viewport guest

- **Status** — Accepted; **Preview page pill / principle 63 clause superseded by [0116](./0116-resolved-wells-name-origin-and-preview.md)** (per-well extract Preview; mapped-specimen guest deferred); **Page/HTML objects superseded by [0119](./0119-html-is-archival-at-ingest.md)** (archival fragment in chrome, not public compositor; no ingest strip); **_not sealed_ bar fact superseded by [0160](./0160-sealed-leaves-the-copy.md)** (*not published*)
- **Date** — 2026-09-19
- **Argued in** — study 18
- **Supersedes** — the HTML paper-disclosure clauses of [0113](./0113-feed-map-resolve-is-a-source.md) §4 (extract → typeset fragment under the mapper; Preview page enabled only on a resolve pair; no modal). File-pair disclosure in 0113 §4 stands. The “Preview disclosure stay” sentence of [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md) is superseded for `html`.
- **Extends** — [0113](./0113-feed-map-resolve-is-a-source.md), [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md), [0093](./0093-compositor-owns-the-head.md), [0046](./0046-typesetting-not-in-the-record.md)

## Context

0113’s disclosure answered “did we extract the right URL?” Connecting a feed asks whether the
author is happy with those bytes living forever, and whether a stranger will see the page they
think they will. Those are two objects (principle 22). A 14px `prose` fragment under the mapper
is a third typesetting — not the stored `html` field, not the host compositor. It also only
opened for an extract pair, so a full-text `content:encoded` map had no Preview page.

A modal is for the one action that cannot be walked back ([0035](./README.md)). A preview is not
that. A `/feeds/preview` route would wrap the public article in app chrome. An iframe of the
publisher URL is still their site.

## Decision

**The mapped sample is a specimen, not a record.** Preview page opens a full-viewport guest with
two named views of that specimen.

| View | Object |
| --- | --- |
| **Page** (default) | ~~The mapped bag, typeset with `@permapress/reader` (`Masthead` + `PostArticle` + host footer). Same compositor as permapress.xyz.~~ **Superseded by [0119](./0119-html-is-archival-at-ingest.md):** the stored `html` fragment typeset in Imprint chrome (`Masthead` + `imprint-prose`). Not the public compositor; no invented mapped head. |
| **HTML** | ~~After sanitize and the ingest strip.~~ **[0119](./0119-html-is-archival-at-ingest.md):** the `html` field we would store, after sanitize only. Mono, paper, wrap. Not pretty-printed. |

The tool bar is the frame: *From the sample item* plus the URL as a link, *not sealed*, Page,
HTML, Close. Escape closes. No scrim. No invented `/{slug}-{trunc}`. No record panel.

Honesty on Page:

- No seal.
- Dateline is *Sample · {reading time}*, not *Published* and not a control.
- ~~Author names if the map has them; no invented circle; no identity link.~~ Head elements only if present in the fragment ([0119](./0119-html-is-archival-at-ingest.md)).
- If any image still points at the publisher, the bar states that fact once.

**Preview page** is a quiet pill, offered when `html` is mapped — extract *or* a copied field.
It is not a step on the way to Connect and does not open on Load sample. **Preview JSON** stays
on FieldMapper. **Preview file** stays 0113’s in-place disclosure for a file-only pair. When
`html` and a file are both mapped, Preview page shows the `html` fragment; feature files are
not invented into that Page view ([0119](./0119-html-is-archival-at-ingest.md)).

The live publisher URL is a citation in the bar, not the preview.

## Alternatives

Taller disclosure — refused; the measure is still the mapper column.
Confirm modal — refused; 0113 and principle 20.
SPA route with the sidebar — refused; that is not the public page.
Host preview URL — deferred; the reader package is the shared compositor. Revisit if it and
`apps/site` actually diverge.
Iframe of the live URL — still refused.

## Consequences

- Principles 60–63. 0113 §4’s file table stands. Principle 59’s resolve behaviour stands.
- `PostArticle` specimen mode remains for other surfaces; Preview Page uses archival fragment
  chrome per [0119](./0119-html-is-archival-at-ingest.md).
- `FeedMapPage` mounts the guest from the `html` we would store. Do not
  `dangerouslySetInnerHTML` the extract under the mapper.
- A host preview endpoint is not required to ship.
