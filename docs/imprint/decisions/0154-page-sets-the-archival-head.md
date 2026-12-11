# 0154 — Page sets the fragment’s head as the public page sets it; the bytes stay plain

- **Status** — Accepted; **refused stored-class alternative superseded by [0174](./0174-html-is-an-h-entry.md)** (h-entry classes)
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (assemble Preview did not look like a post)
- **Supersedes** — —
- **Extends** — [0119](./0119-html-is-archival-at-ingest.md), [0127](./0127-assemble-writes-named-blocks.md), [0093](./0093-compositor-owns-the-head.md)

## Context

0127 writes the head as plain tags: `<h1>`, `<p>` for the dek, `<p>` for the byline,
`<figure>`. The stored fragment has to read on `arweave.net/{tx}` without Imprint, so it
carries no classes. 0119 typesets that fragment in Imprint chrome with `imprint-prose`.

`imprint-prose` is body prose. It has no headline, dek or byline. On Page the `<h1>` fell
through to the SPA's base `h1` (36px, bold, 20px under), and the dek and byline were set as
19px body paragraphs in ink — indistinguishable from the first lines of the article. An
author approving the bytes saw a page that looked nothing like the post a stranger will
read, and could not tell which lines assemble wrote.

The guest knows exactly which blocks assemble wrote and in what order. CSS alone does not:
a dek and a byline are both `<p>`.

## Decision

**Page sets the fragment's head the way `PostArticle` sets the composed head. The stored
string, and the HTML view, are unchanged.**

- `assembleStoredHtml` returns `head`: the blocks it wrote ahead of body, in order. Omitted
  blocks are not in it.
- At render, `typesetArchiveHead` marks the leading elements of a copy of the fragment with
  `data-imprint-head`. A mark lands only when the tag is the one assemble writes for that
  block (`h1`, `p`, `p`, `figure`); the first mismatch stops the walk.
- With no assemble, a leading `<h1>` is marked `headline`. It is in the fragment
  (0119); setting it as a headline is typesetting, not invention. Nothing else is guessed —
  an extract's first `<p>` stays body.
- Values are the public head's, defined once in the Imprint sheet:

| Block | Size | Weight | Leading | Tracking | Colour | Above |
| --- | --- | --- | --- | --- | --- | --- |
| headline | 40px | 800 | 1.08 | −0.035em | `--ink` | 0 |
| dek | 19px | 400 | 1.625 | — | `--ink-2` | 18px |
| byline | 14.5px | 700 | 1.35 | −0.012em | `--ink` | 16px |
| feature | — | — | — | — | — | 32px; image full measure, 16px radius |
| first body element | — | — | — | — | — | 36px |

- The byline is one sentence in the bytes, so it is one setting on Page: the public names
  line. We do not split *Name · 12 March 2026* to grey the date. No seal, no octagon, no
  *Published* (principle 62).
- The *Sample · {reading time}* line stays above the fragment as chrome, 16px over the
  first block. It is not moved into the head; it is not in the bytes.

## Alternatives

- **Write `class="dek"` / `class="byline"` into the stored tags** (study 19's prototype
  did). Refused here: it changes sealed bytes for one host's typesetting (0046), and it
  breaks the derive/assemble parity fixture with permapress-api. Open if a publisher asks
  for semantic hooks in their archive.
- **Render head blocks from mapped fields beside the fragment.** Refused: 0119 — Page shows
  the bytes we would store, not a composed head.
- **Positional CSS** (`h1:first-child + p`). Refused: cannot tell a dek from a byline when
  the dek is omitted.
- **Style every `h1` inside `imprint-prose`.** Refused: a later `<h1>` in a body is prose
  (0093 rule 1), and the public sheet would change for a guest's sake.

## Consequences

- Principle 67 gains a sentence.
- `SamplePreviewModel.head`; `typesetArchiveHead` in `feedMapSamplePreview`. Parity
  fixture unchanged.
- The rules live in `@permapress/imprint` beside `imprint-prose`, scoped by the attribute,
  so the public post page is untouched. If `PostArticle`'s head values move, these move with
  them.
- Customising this setting is a premium theme question (0057), not this record.
