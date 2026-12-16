# 0315 — An unnamed record is named by its kind, and imprint holds the words

- **Status** — Accepted
- **Date** — 2026-12-15
- **Argued in** — no study — decided in review (code review PP-0075, PP-0112)
- **Supersedes** — —
- **Extends** — [0208](./0208-portfolio-details-is-a-guest.md)

## Context

A record with no name or title was printed about ten ways. One unnamed identity read *Unnamed*,
*Unnamed identity*, *New Identity* or *Untitled* depending on the screen. An unnamed publication was
*Untitled Publication* in the app and *Untitled publication* in imprint and on public pages. An
untitled post was *Untitled post* in its editor, Preview and portfolio rows, and *Untitled* in the
posts list, Trash and on its public page. Imprint's `publicationName`, `identityName` and
`postTitle` carried fallbacks of their own, but the app spelled its own strings instead of calling
them, so nothing kept the two sides in step.

[0208](./0208-portfolio-details-is-a-guest.md) already named an unnamed portfolio *Untitled
portfolio*. No record fixed the other three.

## Decision

**An unnamed record is called by its kind, in the app and on public pages alike:**

| Kind | Fallback |
| --- | --- |
| Post | *Untitled post* |
| Publication | *Untitled publication* |
| Portfolio | *Untitled portfolio* (0208) |
| Identity | *Unnamed identity* |

An identity is a person or an organization, so it is *unnamed*, not *untitled*.

**The words live in imprint.** `UNNAMED` in `packages/imprint/src/seedData.ts` holds them, keyed by
model name, and `postTitle`, `publicationName`, `portfolioName` and `identityName` return them. The
app reads `UNNAMED` or the helpers and spells none of the four itself, so a list, a picker, a manage
head, the handle sheet, Trash and the public page can't drift apart.

A public post page with no title now reads *Untitled post*, not *Untitled*; an identity page with no
name reads *Unnamed identity*, not *Untitled*. Share cards and page titles follow, since they read
the same helpers.

Portfolio sections and clips are not records of these four kinds and keep *Untitled*.

## Alternatives

- ***Untitled* for everything.** Shortest, and what public post pages printed. In a list that mixes
  kinds (Trash, the publish card) it doesn't say what the row is, and an untitled post's editor
  head already said *Untitled post*.
- ***Untitled identity*.** Consistent in form with the others, but a person has a name, not a
  title.
- ***New Identity* for an identity not yet published.** It describes the draft's state, not its
  name, and stays wrong after the first Publish.
- **Keep the strings in the app and test them there.** A test would catch drift between app files,
  not between the app and the public pages, which read imprint.

## Consequences

- `UNNAMED` and `portfolioName` are exported from `@permapress/imprint`. The reader and the site's
  portfolio head, social tags and share card call `portfolioName`.
- `packages/imprint/src/seedData.test.ts` pins the four strings. `test:imprint-drift` fails when an
  app source file spells one of them, or *New Identity* or a bare *Unnamed*, as a string.
- Public pages that printed *Untitled* for a post or an identity print the kind noun after their
  next render. Slugs are unaffected: paths read the stored name, not the fallback.
