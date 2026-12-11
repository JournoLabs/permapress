# 0265 — The host head carries linked data generated from the record; the sealed html carries none

- **Status** — Accepted; the licence clause of *Language, licence and kind wait for their properties* is **superseded by [0273](./0273-a-licence-is-read-in-the-record-panel.md)**
- **Date** — 2026-11-02
- **Argued in** — no study — the *Record options* report (2026-10-24) and review of what search
  engines read. Click-through: `permapress-imprint-linked-data-app.html`
- **Supersedes** — —
- **Extends** — [0093](./0093-compositor-owns-the-head.md), [0108](./0108-date-published-is-author-dateline.md),
  [0132](./0132-inclusion-needs-both-sides.md), [0135](./0135-a-post-may-be-in-many-titles.md),
  [0174](./0174-html-is-an-h-entry.md), [0239](./0239-media-is-served-through-the-host.md),
  [0257](./0257-the-record-as-read-from-real-posts.md)

## Context

A public post page's head has a title, a description, a canonical link and Open Graph tags, and
nothing else. Search engines and citation tools read schema.org JSON-LD and, for scholarly work,
Highwire `citation_*` tags. Archives and harvesters read Signposting `Link` headers. PermaPress pages
send none of them.

0174 keeps schema.org out of the sealed html, and that still holds: a fragment has no `<head>`, and a
host URL written into a permanent document goes stale when the host changes. 0093 gives the host
head to the compositor, but no record says what the compositor may put there beyond the page's
title and card. The `seed-rdf-archive-requirements` handoff lists this as a decision PermaPress
owes.

## Decision

**Record pages may carry linked data in their head and response headers. The renderer generates it
from the record it already reads, and it states nothing the record doesn't hold.**

- **The sealed html is unchanged.** 0174 stands: no JSON-LD, no `itemprop`, no RDFa in the archive
  document.
- **Post pages come first.** Publication, identity and portfolio pages follow under the same rules.
  Version pages and `/changes` carry none, because their canonical is the post (0257).
- **No field exists only for search.** Every value comes from a sealed property, an attestation or a
  rule already recorded. Nothing the product can't observe, such as ratings, view counts or
  `interactionStatistic` (principle 14).

### A post page's JSON-LD

One `<script type="application/ld+json">` in the head, holding one object:

| Property | Value |
| --- | --- |
| `@type` | `Article`, until Post has a property that names the kind of writing |
| `@id`, `url`, `mainEntityOfPage` | The canonical home (0135), on every rendering, including a title's path |
| `headline` | `title` |
| `description` | `summary`, when there is one |
| `image` | The feature image at `https://{host}/media/{tx}` (0239), when there is one |
| `datePublished` | The byline dateline, `datePublished` (0108) |
| `dateModified` | The `at` of the newest Publish (0257). Omitted when the history couldn't be read |
| `author` | Each Identity in `authors`, as a `Person` with `name` and its identity page as `url` |
| `isPartOf` | The home title, as a `Periodical` with `name` and `url`, only when the home is a title |
| `archivedAt` | The sealed html's transaction on `arweave.net` |

- **The author is never the attester.** A session key attests for many writers, so the wallet stays
  in the record panel and out of `author`.
- **No `publisher`.** The host isn't the publisher, and a title is named once, as `isPartOf`. Google
  marks a missing `publisher` as optional.
- **`isPartOf` follows membership, not the pointer.** A title is named only where 0132 makes the post
  a member. Other titles join when the host reads Inclusions (0257).
- **Language, licence and kind wait for their properties.** Until Post has `inLanguage`, `license` and
  a kind of writing, the JSON-LD omits them and `<html lang>` stays `en`.

### Headers and other tags

- **Signposting:** a post page sends `Link` headers for `cite-as` (the canonical home) and `author`
  (each identity page). `describedby` waits for a machine-readable description to point at.
- **Highwire `citation_*` tags** wait for the kind of writing, and appear only on research posts.
- **An XML sitemap,** when built, gives each record page's `lastmod` as its newest attestation time.
  It doesn't replace 0096's footer.

### Who writes it

The site hand-writes the JSON-LD first. `@seedprotocol/rdf`'s `toJsonLd` replaces it only when its
output matches, field for field, on a shared fixture set (ask 7 of the handoff).

## Alternatives

- **JSON-LD or microdata in the sealed html.** Refused by 0174, and it would write host URLs into a
  permanent document.
- **Microdata or RDFa on the host page's body.** Refused: it mixes typesetting with data (0046), and
  0093's strip would have to keep attributes in step.
- **`@seedprotocol/rdf` from the start.** Not yet: it's unreleased and unreviewed. The hand-written
  output becomes the fixture it has to match.
- **`publisher` set to PermaPress.** Refused: it credits the host with the writing.
- **`author` from the attester.** Refused: it credits a key, as above.
- **Wait for `genre`, `inLanguage` and `license`.** Refused: everything in the table above is in the
  record now.

## Consequences

- `PublicLayout` takes JSON-LD and `Link` headers from the route. The post routes build them from
  the reads they already make: the post, its authors, its history and its home. No new read.
- The JSON-LD is part of the cached HTML, so `dateModified` lags a new Publish by the page's
  `s-maxage` and one stale serve, as the body does.
- A fixture test covers the object for a post with no summary, no feature, two authors, a title
  home and a `/posts` home. `archivedAt` and the output as a whole get one manual run through
  validator.schema.org and Google's Rich Results Test before release.
- Non-English posts keep a wrong `lang` until Post has `inLanguage`
  ([schema gap](../schema-gaps.md#kind-language-and-licence-on-post)).
- Where search engines should send readers for posts that also live on the author's site is still
  0256's deferred decision. The canonical stays the home.
