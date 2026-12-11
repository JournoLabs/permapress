# 0119 — Stored `html` is archival at ingest; head twins strip only when typesetting

- **Status** — Accepted
- **Date** — 2026-09-19
- **Argued in** — review (Field Mapper Preview; permanent archive vs public compositor)
- **Supersedes** — the ingest sentence of [0093](./0093-compositor-owns-the-head.md) (“Ingest fills fields and leaves `html` as prose” and strip on store); [0113](./0113-feed-map-resolve-is-a-source.md) §2 step 3’s “then 0093 strip”; [0115](./0115-sample-preview-is-a-guest.md) Page/HTML definitions that treat Page as the public compositor and HTML as “after sanitize and the ingest strip”
- **Extends** — [0093](./0093-compositor-owns-the-head.md) (render-time strip stands), [0046](./0046-typesetting-not-in-the-record.md), [0115](./0115-sample-preview-is-a-guest.md), [0116](./0116-resolved-wells-name-origin-and-preview.md)

## Context

Public post pages and network reads assemble a composed head (`title`, `summary`,
`featureImage`, byline) and then body HTML. Source fragments from Ghost, WordPress,
RSS, and URL extract often repeat those head elements at the top of `html`. The
compositor must drop leading twins so layout and re-ordering stay honest ([0093](./0093-compositor-owns-the-head.md),
principle 01).

Publish is a different object. Premium authors define how a post is archived
permanently. Redundancy in the sealed `html` field is a feature: that property should
be able to stand alone as a representation of how the piece first appeared (headline,
summary, byline, images), independent of how PermaPress typesets the public page.
Stripping twins at Bring-in or feed extract rewrites the archival bytes for the sake of
one host layout.

Field Mapper Preview was showing the public compositor over a stripped fragment, which
answered “how would permapress.xyz look?” rather than “what would we store?”

## Decision

**Ingest and extract do not strip leading title / dek / feature twins from `html`.**
Fill schema head fields from metadata or the map as today; leave the fragment intact
(after Readability and sanitize). Render-time strip on the public host and reader
remains the guarantee for composed pages, including sealed posts that never saw our
import path.

**Preview Page is not the public layout.** The guest typesets the **stored `html`
fragment** with Imprint chrome (Masthead, measure, `imprint-prose`, toolbar, optional
footer) for readability. Headline, dek, byline, and images appear only if they are in
that fragment after Readability. Do not invent mapped `title` / `summary` /
`featureImage` / authors into the Page view. **HTML** is the same string as mono
source. Readability omissions are a separate issue; 0119 does not fix the extractor.

## Alternatives

- **Keep ingest strip “for clean drafts.”** Refused: that is typesetting the record
  ([0046](./0046-typesetting-not-in-the-record.md)).
- **Preview as public PostArticle.** Refused: previewing archive bytes, not host
  layout.
- **Trust body and skip schema fields on the public page.** Still refused (0093 /
  0043); compositor strip stands.

## Consequences

- Principles 01, 60, 61. Feed-ingest and Bring-in stop calling the 0093 ingest strip.
- 0093’s render rules and “sealed bytes unchanged” stand.
- 0116’s per-well extract Preview (Page = that extract only; no invented mapped head)
  is consistent with this record.
