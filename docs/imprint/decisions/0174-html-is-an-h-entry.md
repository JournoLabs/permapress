# 0174 — `html` holds the archive document, an h-entry. The body is its `e-content`

- **Status** — Accepted; **parity consequence superseded by [0177](./0177-the-archive-is-written-by-the-spec.md)** (one implementation, in the SPA and in feed-ingest); **open twin question settled by [0178](./0178-the-editor-edits-the-body.md)**
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (with the Seed developer: where the body lives once
  `html` is the archive)
- **Supersedes** — the Tag column of [0127](./0127-assemble-writes-named-blocks.md); the refused
  alternative *“Write `class="dek"` / `class="byline"` into the stored tags”* in
  [0154](./0154-page-sets-the-archival-head.md), which 0154 left open for semantic hooks; the
  sentence *“`html` is the article after the head”* in
  [0093](./0093-compositor-owns-the-head.md)
- **Extends** — [0119](./0119-html-is-archival-at-ingest.md),
  [0127](./0127-assemble-writes-named-blocks.md), [0154](./0154-page-sets-the-archival-head.md),
  [0093](./0093-compositor-owns-the-head.md)

## Context

0119 made the stored `html` the archive: a document that stands alone on `arweave.net/{tx}` with
its headline, dek, byline and images. 0127 has assemble write those head blocks into `html` ahead
of the body. The rest of the product never caught up. The editor loads `html` and writes
`editor.getHTML()` straight back, as though it held only the body. The public page finds the body
by cutting a guessed head off the top (0093). That guess knows title, dek and feature but not the
byline. An assembled post with its byline on prints the byline twice on the public page.

The obvious fixes cost more than they save:

- **A second property** (`body` beside `archiveHtml`). Two uploads and two attestations per
  version, and two sealed values that can disagree with nothing to say which is right.
- **Renaming `html`.** Every sealed post, `@seedprotocol/query` reader and the permapress-api parity
  fixture names it. Readers would carry both names forever.
- **The SDK's `===FILE_SEPARATOR===`.** It packs sibling storage files into one upload. It does not
  mark a region of a page, and a packed upload doesn't open as one.
- **Comment markers** (`<!-- body -->`). `sanitizeHtml` removes comments, and it runs before the
  body is read.

What is missing is a boundary in the document that a reader can find without guessing, written in
HTML that someone who has never heard of PermaPress can read.

## Decision

**1. One sealed copy.** `html` holds the archive document. There is no body property and `html`
keeps its name. The body is always read out of the archive, never stored beside it.

**2. The archive is a microformats2 h-entry.** Assemble writes it, in 0127's fixed order:

```html
<article class="h-entry">
<header>
<h1 class="p-name">The Case for Paper</h1>
<p class="p-summary">Why a published page may never tint the reading surface.</p>
<p><span class="p-author h-card">Maya Chen</span> · <time class="dt-published" datetime="2026-03-12T12:00:00.000Z">12 March 2026</time></p>
<figure><img class="u-featured" src="…" alt=""></figure>
</header>
<div class="e-content">…the body, normalized…</div>
</article>
```

| Block | Reads | Tag | Class |
| --- | --- | --- | --- |
| Headline | `title` | `<h1>` | `p-name` |
| Dek | `summary` | `<p>` | `p-summary` |
| Byline | authors + `datePublished` | `<p>` | each name a `<span class="p-author h-card">`; the date a `<time class="dt-published">` |
| Feature | `featureImage` | `<figure><img>` | `u-featured` on the `<img>` |
| Body | the body | `<div>` | `e-content` |

- These classes name what each part *is*, not how it looks. They are the standard IndieWeb
  readers, feed tools and archivists already parse. They are not typesetting (0046), which is what
  0154 refused.
- 0127's inclusion rules stand: an empty block omits its tag. With no head blocks at all there is
  no `<header>`; the `article` and `e-content` remain.
- The byline is still one sentence (0127, 0154). `datetime` is the full ISO instant when
  `datePublished` parses; the printed date is the UTC day. An unparseable date prints as stored,
  with no `datetime`.
- The body goes into `e-content` **normalized**: parsed and re-serialized, so it is balanced. A
  stray `</div>` in a body would otherwise close `e-content` early. Normalizing is idempotent;
  nothing else about the body changes.
- No classes beyond the table, no schema.org attributes, no JSON-LD. Facts *about* the archive
  (body hash, template version, seed ids) go in Arweave tags or a manifest, not the document.

**3. The body is read in this order.** `extractBody` takes the first that applies:

1. **`e-content`** of the outermost `h-entry`. Not one inside a nested microformat — an h-entry
   quoted in the body keeps its own.
2. **`[itemprop=articleBody]`**, for schema.org archives other clients write.
3. **A lone outermost `<article>`**, minus its direct `<header>` and `<footer>`. With two or more,
   nothing says which is the body, so this step does not apply.
4. **The whole fragment.** This is every post sealed before this record, which held body only, and
   every extract-mapped feed post (0119 leaves those fragments as the source wrote them).

The result says which step produced it. Only step 1 is exact.

**4. The round trip is a guarantee.** `extractBody(assembleArchive(head, body))` returns
`normalizeFragment(body)`, from `e-content`, and assembling that result again reproduces the same
bytes. `scripts/test-archive-document.ts` checks this over 500 generated bodies, including nested
and quoted h-entries, stray closing tags, a literal `</body>`, entities and scripts.

**5. The editor edits the body. Every write assembles.** The editor loads `extractBody(html)`. A
save, and every Publish, assembles the archive again from the current fields and that body, so the
sealed head never trails an edited title or summary.

**6. The compositor still owns the host head.** The public page and the reader typeset
`extractBody(html)` and still run 0093's leading-twin strip over it. For an assembled archive the
strip finds nothing, because the head is outside `e-content`. For a step 4 fragment it does what
it does today.

## Alternatives

- **Store the body and the archive separately** (the Seed developer's option A). Simple to read,
  but it doubles the text on Arweave and the attestations per version, and the two can disagree.
  Refused on that last point; the h-entry boundary makes the single copy safe to read.
- **A bare `<article><header>…</header>…</article>`.** Refused: a body can contain its own
  `<article>` (an embedded post, a quoted piece), and nothing marks *the* body.
- **`class="dek"` / `class="byline"`** (study 19's prototype). Still refused: those are names for
  one host's layout. h-entry's are a shared vocabulary.
- **Also write `itemprop="articleBody"` and JSON-LD.** Not now. Fragments have no `<head>` for
  JSON-LD, and `itemprop` wants `itemscope` on the article. Readers accept `articleBody` from other
  clients (step 2); writing it can be added without changing the body boundary.
- **A full `<!doctype html>` document with relative `assets/…` paths behind an Arweave path
  manifest.** Deferred, not refused. The SDK's image step re-parses `html` as a fragment and would
  drop `<html>`, `<head>` and `<body>`. Relative paths only resolve inside a manifest, so a bare
  `arweave.net/{tx}` would lose its images. It changes what the EAS record points at and how the
  public tier reads a post (0082, 0136, 0156). It needs SDK support and its own record. The h-entry
  markup carries over to it unchanged.
- **Read with a Readability-style heuristic.** Refused as a step. Step 4 returns the fragment, and
  the compositor's 0093 strip is the one heuristic, applied only where a head is drawn.

## Consequences

- `@permapress/imprint` gains `assembleArchive`, `extractBody`, `normalizeFragment` and
  `formatArchiveDate` (moved from the app, output unchanged). Tested by
  `bun run test:archive-document`.
- **Parity first.** `assembleStoredHtml` must not switch to `assembleArchive` until
  `permapress_api/auto_publish/derive_assemble.py` writes the same bytes, or Auto-publish and Turn
  on seal different archives from one map (0127). The derive/assemble parity fixture changes with
  both.
- 0154's `typesetArchiveHead` can mark blocks by class instead of by tag order. That fixes its
  dek-versus-byline ambiguity in archives other clients write.
- The byline printing twice on the public page ends once the post routes read `extractBody`.
- Opening a step 4 post that carries its own head (a Ghost extract) in the editor and saving it
  writes our `<header>` above the source's own headline. The public page is unaffected (0093 strips
  the twin), but Preview shows both. Whether the editor offers to drop a leading twin on first save
  is open.
- Not yet checked: the SDK re-serializes `html` with parse5 when it rewrites data-URI images. The
  round trip is tested against linkedom only; a test through the SDK's parse5 path should come with
  the editor change.
- Principle 67 gains a sentence.
