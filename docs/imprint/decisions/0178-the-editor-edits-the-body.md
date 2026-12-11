# 0178 — The editor edits the body; Publish writes the head from the Post's fields

- **Status** — Accepted; §3 (feature off) is **superseded by [0292](./0292-feature-is-a-property-reference.md)**
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (switching the editor and renderers onto 0174)
- **Supersedes** — 0174's open consequence *“Whether the editor offers to drop a leading twin on
  first save is open”*
- **Extends** — [0174](./0174-html-is-an-h-entry.md), [0177](./0177-the-archive-is-written-by-the-spec.md),
  [0119](./0119-html-is-archival-at-ingest.md), [0127](./0127-assemble-writes-named-blocks.md),
  [0093](./0093-compositor-owns-the-head.md)

## Context

0174 §5 says the editor edits the body and every write assembles the archive again. Doing it
raised three questions 0174 did not answer:

- **Where the head comes from.** The editor holds only the body. The head has to come from the
  Post's fields, and those change in Details without the editor saving.
- **Feature.** `featureImage` is uploaded as its own image property. Its Arweave URL does not
  exist until the Publish that would have to print it in the html.
- **html from before 0174.** An imported post (Bring-in, a Ghost or WordPress extract) often opens
  with its own `<h1>` and dek (0119 keeps them). Wrapping it as an h-entry puts our `<header>` above
  the source's head, so the archive prints the headline twice.

## Decision

**1. The editor loads the body and saves the archive.** It loads `archiveBody(html)` and saves
`assembleArchive(head, editor html)`. `head` is headline, dek and byline from the Post's title,
summary, author Identities' display names and `datePublished`. Saves are ordered: an older
keystroke's save never lands after a newer one's.

**2. Every Publish writes the archive again first.** Both Post publish paths run
`assemblePostArchive` before anything is read for upload, so the sealed head never trails a
title, summary or byline changed in Details. It runs after the *nothing to publish* guard: an
unchanged Post is not re-sealed for a rebuild. An html that has not resolved, whose value is
still a storage id, is left alone.

**3. Feature stays off for the editor's archive,** as 0127 starts it. The public page still draws
the feature from the image property.

**4. html from before 0174 moves its head into the header.** When `archiveBody` reads anything
other than an h-entry, it takes the whole fragment and drops at most:

- the first element, if it is an `h1`–`h6` whose text is the title, and
- a `p` right after it, or first, whose text is the summary.

Text is compared with whitespace collapsed and typographic quotes straightened; otherwise it must
match exactly. Nothing else moves: a later repeat stays (0093 rule 1), and a near-miss headline
stays. This is a move, not a strip. The archive still prints the headline once, in `p-name`, so
0119's objection, rewriting the record's words for one host's layout, does not apply. A source's
own `<article>` is kept whole; `extractBody`'s dropping of its header and footer is for reading
only.

**5. Every renderer reads the body.** Public post pages, reader cards, the reader preview and the
network pages call `postBodyHtml` / `extractBody`. Render order is extract → strip a leading
twin (0093) → sanitize (0175) → typeset. The record panel still links the archive's transaction.

## Alternatives

- **Keep html in sync from every field edit** (title, summary, authors). Refused: every place that
  edits a field would have to know about the archive. One rebuild before Publish covers them all.
- **Leave pre-0174 html unwrapped until the author edits the body.** Refused: the next Publish
  would seal a record without the h-entry the public tier now reads first.
- **Strip with `stripLeadingHead`'s matching.** Refused for writes: it is fuzzy (prefix matches)
  and drops any leading image when a feature is drawn. Fine for typesetting, too loose for the
  record.
- **Print the feature from a `data:` URI and let the SDK materialize it.** Uploads the
  photograph twice. Revisit with SDK help (see 0177's change request).

## Consequences

- The first Publish of a post from before 0174 changes its html. Its leading title and summary
  repeat move into the header, and the patch diff shows `html` changed.
- An author who typed the headline into the body as well as the title keeps both. The public
  page strips the twin (0093); the archive shows both.
- Saves in the editor run the parse5 normalize per keystroke (0177). Fine for article lengths;
  watch it for very long imports.
- Feature in the editor's archive needs its own decision once the image's URL can be known at
  Publish.
