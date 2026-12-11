# 0113 — A URL on the feed map is resolved, then paired

- **Status** — Accepted; **persist / source-id clauses superseded by [0114](./0114-feed-map-resolve-is-field-mapping-resolve.md)**; **HTML preview disclosure superseded by [0115](./0115-sample-preview-is-a-guest.md)**; **§2 step 3 ingest strip superseded by [0119](./0119-html-is-archival-at-ingest.md)**
- **Date** — 2026-09-18
- **Argued in** — study 17 review (after use)
- **Supersedes** — the “pipeline may resolve `html` from `importUrl` without a pair” clause of the RSS feed-map note in [`schema-gaps.md`](../schema-gaps.md)
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md), [0080](./0080-bring-in-is-one-flow.md), [0093](./0093-compositor-owns-the-head.md)

## Context

Teaser feeds put a permalink in `link` and a sentence in `description`. Podcasts put
HTML in `link` and the episode file in `enclosure`. Some feeds put a media file in
`link` itself. The author needs to say, for each URL-shaped field, whether the pipeline
should **extract a page** into `html` or **fetch a file** into `featureImage` / `audio`
/ `video`.

A 1:1 copy of `link` → `html` writes the URL into the body. A silent “if it looks like
a URL, fetch it” hides the pair. A mode dropdown on `html` is the mapper study 17
refused. The two-pane machine stays; the host adds sources that *are* the resolved
thing.

`audio` and `video` are not on `Post` yet. The map imagines them. The shipping mapper
omits those targets until the schema has the properties (principle 15).

## Decision

**Probe each URL-shaped field on the server. Inject a typed source, or inject nothing.
The pair is the ask. The preview is the extract or the file, from the sample item.**

### 1. When to probe

After **Load sample**, not before. The SPA does not `fetch` the item URL ([0080](./0080-bring-in-is-one-flow.md)
CORS). Host → billing/feeds API.

URL-shaped fields, in order, from the sample item:

- `link`
- `enclosure` (`url` + `type` when the parser keeps them)
- `media:content` / `media:thumbnail`
- `guid` only when it is an `http(s)` URL
- any other flattened RSS source whose value parses as `http(s)`

One HEAD (Range GET if HEAD is refused) per distinct URL. Classify `Content-Type`;
use the filename only when the type is missing or `application/octet-stream`.

| Class | Injected source **label** | **kind** (mono word) | Honest Auto-map target |
| --- | --- | --- | --- |
| `text/html` | `page` | `extract` | `html` |
| `image/*` | `image` | `file` | `featureImage` |
| `audio/*` | `audio` | `file` | `audio` (when the property exists) |
| `video/*` | `video` | `file` | `video` (when the property exists) |
| unknown / failed | — | — | sentence under the URL field: *Could not tell what this URL is.* |

An HTML URL is never a `video` source. YouTube, Vimeo, and article permalinks are
pages. We can extract `html`. We cannot take their file.

A podcast item with an HTML `link` and an mp3 `enclosure` injects **both** `page` and
`audio`. Do not collapse them.

Until `Post.audio` / `Post.video` exist: do not inject those file sources and do not
draw those targets. A fact is allowed: *This item has an audio file. The Post model
cannot hold it yet.*

The raw XML field stays on the left so `link` → `importUrl` remains a copy.

### 2. Source ids (persist this)

FieldMapper mappings stay `{ sourceId, propertyName }`. Resolved sources use:

```
resolve:{rssSourceId}:{job}
```

Examples: `resolve:rss-link:extract`, `resolve:rss-enclosure:file`.

`rssSourceId` is the flattened id from `@seedprotocol/mapping` (`rss-link`, …).
`job` is `extract` or `file`.

`SourceNode.meta` on the injected well (host-only, not required on disk):

```
{ resolve: 'extract' | 'file', from: 'rss-link', class: 'html' | 'image' | 'audio' | 'video' }
```

The pipeline, for each new item:

1. Apply ordinary mappings (copy / coerce) as today.
2. For each `resolve:{id}:{job}` mapping, read that field’s URL on **this** item.
3. `extract` + HTML → same Readability path as Bring-in → `html` (no leading-head strip at
   ingest; [0119](./0119-html-is-archival-at-ingest.md). Public pages still strip when typesetting
   per [0093](./0093-compositor-owns-the-head.md)).
4. `file` + matching media type → fetch bytes; store on `featureImage` / `audio` /
   `video` the way feature-image ingest already stores a file (not the remote URL).
5. Type mismatch or fetch failure → fail **that item**. Runs get a sentence
   (*Could not extract this URL.* / *This URL is a page, not a video file.*).

The map is intent for the feed. The sample’s MIME only decides which wells to show
and what to preview. A later item that does not match the job fails; it does not
silently copy the URL into `html`.

`importUrl` is the citation. If the author pairs a resolve source to `html` /
`featureImage` / `audio` / `video` and `importUrl` is unmapped, also map the
originating URL field to `importUrl` and state that fact.

### 3. Auto-map

Host Auto-map (do not wait for the SDK):

- A full-text RSS field (`content:encoded`, or `description` when it is clearly
  article HTML) → `html`, **preferred** over extract.
- Else `resolve:{link}:extract` → `html` when a `page` source exists.
- `resolve:*:file` + `image` → `featureImage`.
- `resolve:*:file` + `audio` / `video` → that property, only if the target exists.
- `rss-link` → `importUrl` as today.

Do not Auto-map a raw URL field onto `html`, `featureImage`, `audio`, or `video`.

### 4. Preview

**HTML.** The paper disclosure for extract → `html` is superseded by
[0115](./0115-sample-preview-is-a-guest.md): a full-viewport guest, Page and HTML,
enabled when `html` is mapped. The live URL is still not an iframe.

**File.** Still a paper disclosure under the mapper, sample item only. Fact line:
*From the sample item* plus the URL in mono.

| Pair | Disclosure |
| --- | --- |
| file → `featureImage` | The image, **16px** media radius. |
| file → `audio` | Native `<audio controls>` plus name, type, and duration **only if observed**. |
| file → `video` | Native `<video controls>`. No invented poster. |

Wells stay one line (filename or observed duration). The disclosure is where
they verify a file. HTML verification is 0115.

Quiet toolbar sibling of Preview JSON: **Preview file** when the pair is file-only.
**Preview page** is 0115. Fetching / Extracting are facts, same verbs as Bring-in.
Failure is a sentence. No yellow.

### 5. API

Host endpoint (same auth as feed preview), roughly:

`POST /api/feeds/resolve` `{ url }` →
`{ class, contentType, extractHtml?, mediaProxyUrl?, durationSec?, width?, height?, error? }`

`mediaProxyUrl` is a short-lived host URL for the sample file so the SPA does not
fetch the publisher origin. Do not send the full audio/video bytes as a data URL
in the JSON.

The publish pipeline performs the same resolve on each item; this endpoint is the
map’s sample. Do not make correctness of a later seal depend on the sample call.

## Alternatives

`link` → `html` means extract — refused; FieldMapper copies strings.
Silent fetch when `html` is empty and `importUrl` is set — refused; no pair.
A MIME or “fetch page” dropdown on the `html` well — refused; study 17.
One `page` source for every URL — refused; a podcast would hide the file.
Treat an embed page as `video` — refused; we cannot take the file.
Client `fetch` of the item URL — refused; [0080](./0080-bring-in-is-one-flow.md).

## Consequences

- `FeedsPage` injects resolve `SourceNode`s after Load sample + resolve. Paint
  them like other wells ([0112](./0112-feed-map-pair-is-the-outline.md)).
- `POST_FEED_MAP_TARGETS` gains `audio` and `video` the same day
  `seedSchema.json` does. Not before.
- Pipeline apply must understand `resolve:{id}:{job}` ids. Ordinary
  `@seedprotocol/mapping` `applyMapping` will not fetch.
- Failed resolve is a Run sentence, not a health colour.
- Principle 59.
