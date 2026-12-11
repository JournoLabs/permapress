# 0095 — Public masthead: viewport chrome, wordmark on the index, Open PermaPress

- **Status** — Accepted; the “footer stays in the well” sentence is **superseded by [0096](./0096-host-footer-is-the-sitemap.md)**
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (live public chrome)
- **Supersedes** — the publication-name-in-masthead clause of [0054](./0054-publication-page-is-a-live-index.md); the “publication pages belong to a title” sentence of [0063](./0063-wordmark-owns-host-pages.md); the *Sign in* label in study 10 §02 / 0063

## Context

The studies drew a 56px bar with 20px inset from the viewport and a wordmark whose **letterforms**
are 15px ([0053](./0053-wordmark-is-type.md)). Shipped, the bar’s contents were centred in the
720px well, and the PNG was sized as if 15px were the file — the canvas is padded, so the letters
landed at about 6px. Both made the host look timid.

Separately, study 11 kept the publication name in the bar on the publication index so chrome would
not rebuild when a reader stepped back from a post ([0054](./0054-publication-page-is-a-live-index.md)).
On a live page the name is then in the bar and as the 27px head before you have scrolled — the
failure [0063](./0063-wordmark-owns-host-pages.md) already refused for identities.

The right-hand slot said *Sign in*. There is no account. The app opens without a login; a wallet
is required only to publish. The label offered an action the product does not perform.

## Decision

**The masthead is the frame.** Its contents inset from the viewport (20px, 32px from `sm`), not
from the reading well. The well stays 720px and centred. The footer stays in the well. Studies 10
and 11 already drew this; the implementation had folded the bar into the column.

**A title owns the masthead of its documents, not of its own index.** Post pages keep mark + name
in the bar: the document’s name is the article. The publication index uses the wordmark. The title
owns that page in the head — banner, overlapping mark, name at 27/800 — the same split 0063 gave
identities. The footer of the index does not repeat the wordmark.

**The quiet masthead control is *Open PermaPress*.** Ink-2 text, not a pill. It opens the
authoring app. *Sign in* is retired: there is nothing to sign in to. Session-aware *Edit* for an
owner still belongs in this slot when that island exists ([0041](./README.md), principle 28).

The wordmark crop in [0053](./0053-wordmark-is-type.md) stands: sizes are of the letterforms, not
the 3000×759 file.

## Alternatives

- **Keep the name in the publication-index bar for chrome continuity.** Rejected: the page already
  rebuilds (article → banner and archive). Repeating the largest type is worse than a bar that
  changes.
- **Mark only, no name, on the index.** Rejected: a 28px square in an otherwise host bar is a
  third masthead vocabulary. Wordmark or title, not a leftover glyph.
- **Align the bar to the well.** Rejected: chrome is the frame (principle 05). A well-aligned bar
  reads as a caption of the column.
- **Write / Editor / Get started.** Rejected: the product does not compete on composing
  ([0089](./0089-compose-elsewhere-rss-is-premium.md)), and a pill-strength verb on a published
  page asks the reader to do something. *Open PermaPress* names the destination.

## Consequences

- Principle 37’s “publication pages belong to a title” sentence is narrowed to documents.
- 0054’s four regions stand; only the index masthead contents change.
- Directory records that still say *Sign in* (0061, 0066, 0069) are stale on the label only.
