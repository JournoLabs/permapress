# 0093 — The compositor owns the head; leading html twins are not prose

- **Status** — Accepted; **ingest strip superseded by [0119](./0119-html-is-archival-at-ingest.md)** (render-time strip stands); **“`html` is the article after the head” superseded by [0174](./0174-html-is-an-h-entry.md)** (the body is its `e-content`); **sanitize-before-strip order superseded by [0175](./0175-render-sanitizes-last-against-one-allowlist.md)**
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (public post page duplication of title / dek / feature)
- **Extends** — [0043](./README.md) (title first; feature after the byline), [0046](./0046-typesetting-not-in-the-record.md)

## Context

The Post schema splits the document: `title`, `summary`, `featureImage`, and `authors` are the
**head**; `html` is the **prose**. The public template typesets that split —
title → dek → byline → feature → body — so the byline (attestation dateline, identity marks) has a
place and so a post with a photograph and one without open as the same page ([0043](./README.md),
principle 01).

Source HTML from Ghost, WordPress, Substack, Medium, and RSS `content:encoded` almost always starts
with an `h1` and a hero. Once ingest is the product ([0089](./0089-compose-elsewhere-rss-is-premium.md)),
that duplication is the normal case, not an authoring bug. Rendering the fragment as-is under the
composed head shows two headlines and two feature images.

## Decision

**The public compositor owns title, dek, byline, and feature image.** `html` is the article after
the head.

Anything at the start of `html` that restates a head field the page is drawing is metadata, not
prose. The compositor drops it. Rules:

1. **Leading prefix only.** Walk from the top. Stop at the first node that is not a matching title,
   matching dek, or matching feature. Do not hunt the rest of the document.
2. **Only when the field is drawn.** No `featureImage` on the record → a leading `<img>` stays.
   Never invent a banner from body HTML (principle 02).
3. **Sealed bytes are unchanged.** This is typesetting ([0046](./0046-typesetting-not-in-the-record.md)),
   not a rewrite of the record.

~~**Ingest fills fields and leaves `html` as prose.** URL import and feed maps extract title, summary,
and feature into properties and strip the same leading twins from the stored fragment.~~
**Superseded by [0119](./0119-html-is-archival-at-ingest.md):** ingest and extract leave `html`
intact (archival). Render-time strip remains the guarantee for composed public pages.

## Alternatives

- **Trust the body and skip schema fields.** Rejected: loses 0043 and the byline slot.
- **Ask authors to delete duplicates in the editor.** Rejected: we do not compete on editing
  ([0089](./0089-compose-elsewhere-rss-is-premium.md)); mapped feeds never open the SPA.
- **Ingest-only strip.** Rejected: incomplete the moment a sealed post arrives with a Ghost head.
- **CSS-hide the first `h1`/`img`.** Rejected: still in the outline and the accessibility tree.
- **Rewrite sealed HTML on Arweave.** Rejected: the page is a view of the record (principle 22).

## Consequences

- ~~Public post render sanitizes, then strips the leading head prefix, then typesets.~~ Strip, then sanitize, then typeset — see [0175](./0175-render-sanitizes-last-against-one-allowlist.md).
- ~~Import normalization strips leading twins from stored `html`.~~ See [0119](./0119-html-is-archival-at-ingest.md).
- A later `h1` that restates the title, or the same photograph used again as evidence mid-body, stays.
