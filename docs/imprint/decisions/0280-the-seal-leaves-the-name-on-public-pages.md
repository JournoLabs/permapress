# 0280 — Public pages print no seal beside a name; the record panel and the authoring app keep it

- **Status** — Accepted; the portfolio dateline reading *The record*, its Details subtext and the seal in the record panel's heading are **superseded by [0317](./0317-a-portfolio-opens-its-history-from-the-head.md)**
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review, after an exploration of seed marks (not adopted)
- **Supersedes** — on public pages: the placement of [0005](./README.md) and principle 16 (the mark
  against the name); the sentence of [0006](./0006-seal-not-check.md) that puts the seal against the
  name; the seal as a way into the record in [0277](./0277-a-portfolio-opens-the-record-panel.md);
  *The seal by the name still opens the record* and the *Hiding the seal too* alternative in
  [0278](./0278-a-portfolio-chooses-its-dates-and-earlier-versions.md)

## Context

0006 replaced the check with a seal because a check reads as approval. Beside a name the seal still
reads as a verified badge. A reader takes in its colour, a blue close to the one social platforms
use for verification, its place straight after the name, and its weight, a solid glyph at text
size, before its shape.

On a public page it also tells the reader nothing. Every post, publication, identity and portfolio
a public page prints is attested, so the seal appears beside every name. In the authoring app it does
work: drafts and attested seeds share lists, and the seal is what tells them apart.

A replacement mark was explored (a seed in several forms) and not settled: none read well at 15px.

## Decision

**Public pages print no seal beside a name.** That covers the post byline, the publication, identity
and portfolio heads, and directory rows.

- **The record panel keeps the seal** on its attested rows, where the reader checks the record.
- **The authoring app keeps the seal** where it marks a seed that has a record.
- **A portfolio's dateline opens the record panel.** With *Dates under the name* set to *None* it
  reads *The record* instead of dropping out, so the panel always has a way in. The Details subtext
  reads *With None, the line under the description reads The record. Either way it opens the record,
  with every date in it.*
- **`--seal`, the reserved hue band 190–225, and principles 08 and 17 are unchanged.** They still
  govern every seal that remains.
- This holds until a replacement mark is chosen ([open question 47](../open-questions.md)).

## Alternatives

- **Remove the seal everywhere, the app included.** In some app lists (published identities, a
  publication's seed) the seal is the only marker, so removing it would need words added first.
  That is the same work as drawing the replacement, so it waits for it.
- **Replace it with a seed mark now.** The seed explorations held at 20px and up but not at the
  15px the byline needs. Shipping one would trade one misreading for another.
- **Keep the seal and recolour it in ink.** Keeps the badge's place and weight, which is most of
  the misreading.

## Consequences

- `PostArticle`, `PublicationHeader`, `IdentityHeader`, `PortfolioPage` and `DirectoryRow` no longer
  import `Seal`. `RecordPanel` and the app still do.
- Principle 16 now applies to the authoring app. On public pages, attestation is in the record
  panel.
- Publication and identity pages have no record panel (0054, 0062), so a reader there has no
  attestation cue on the page itself. That was true of what the seal offered too: it opened nothing.
- A post page asks for the record from its dateline (0094), unchanged.
