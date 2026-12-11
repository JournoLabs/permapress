# 0197 — Portfolio work is added from one field in its section. The kind is detected, never chosen

- **Status** — Accepted
- **Date** — 2026-10-14
- **Argued in** — no study — proposal `prototype/permapress-imprint-portfolio-links.html`, click-through
  `prototype/permapress-imprint-portfolio-work-app.html`; decided in review
- **Supersedes** — —
- **Extends** — principle 49, [0080](./0080-bring-in-is-one-flow.md), [0113](./0113-feed-map-resolve-is-a-source.md),
  [0134](./0134-inclusion-pins-a-version.md), [0164](./0164-loading-never-replaces-content.md),
  [0166](./0166-rows-make-room-then-fade-in.md)

## Context

`Portfolio` has a `links` relation and no way to fill it from the app (schema-gaps: *Portfolio
public layout and links manage*). A portfolio is a writer's clips: pieces published elsewhere, plus
photographs, episodes and print PDFs that never had a URL. Every clip tool we looked at (Authory,
Journo Portfolio, Muck Rack, Contently, Clippings.me) opens *Add item* onto a chooser of item types,
then a form. Linktree and Raindrop open one URL field and work the rest out.

Principle 49 already says the URL field is the form for bringing a post in. A chooser of six kinds
would be a second answer to the same question.

## Decision

**Each section has one field: *Add work*. Paste one link or many, one per line, and press Add. Files
dropped anywhere on the section are added the same way. There is no chooser of kinds; the server
probe detects the kind from what the URL or file returns ([0113](./0113-feed-map-resolve-is-a-source.md)'s
resolve path).**

- **Rows arrive at once.** Each link becomes a row holding its URL before anything is fetched, then
  steps through *Fetching · Reading · Saving a copy* like an import run (principle 50). Files step
  through *Reading file · Kept*. Nothing waits behind a spinner ([0164](./0164-loading-never-replaces-content.md));
  rows make room, then fade in ([0166](./0166-rows-make-room-then-fade-in.md)).
- **Where new rows sit.** Work added since the last publish stays at the top of its section in the
  order it was pasted. After Publish it takes its place by date.
- **What is fetched:** title (`og:title`, `<title>`, then the slug), outlet (`og:site_name`, then the
  domain), date published (`article:published_time`, JSON-LD, `<time>`), image (`og:image`), kind,
  and the saved copy ([0199](./0199-every-clip-keeps-a-dated-copy.md)). **Role and Note are never
  fetched.** They start empty and are the author's own words; the outlet's dek is not copied into Note.
- **What isn't added.** A URL already in the portfolio is not added twice; a line that isn't a link
  is skipped. One sentence under the section says which and why.
- **A page that can't be read keeps its row.** Paywalled: *Couldn't read this page.* Gone:
  *This page is gone.* The row states the fact and nothing more (principle 13); the fix (a title, or
  a PDF that becomes the saved copy) is in the item's sheet ([0202](./0202-an-item-opens-in-one-sheet.md)).
  No warning colour (principle 12).
- **Two other routes, named in one sentence under the field:** *your byline* and *your posts*.
  - **Byline.** The author gives one article of theirs; we list the bylines found on that site with
    counts, and the author ticks the ones that are them (principle 79). The results arrive as a list
    to accept into a chosen section, never as published items. It runs once; it does not follow the
    byline afterwards.
  - **Your posts.** A PermaPress post joins a section by pinning a version, as a title includes a
    post ([0134](./0134-inclusion-pins-a-version.md)). It needs no saved copy.
- **The field folds away.** An empty section shows the field open. Once a section has work, the
  field is an ink *Add work* pill in the section head; it opens with Cancel and closes after Add.
- **Add is ink.** Publish is the page's verb and its one `--press` fill (principle 12).

## Alternatives

- **An *Add item* chooser (article, photo, video, audio, PDF, post), then a form per kind.** Refused:
  it asks the author to classify what the URL already says, and gives six forms to maintain.
- **A modal for adding.** Refused: the page is the form (principle 42); the rows the author is adding
  to should stay in view.
- **The field always open on every section.** Refused in review: with the rows below it, it read as
  one more permanent item and made a busy page busier.
- **Auto-follow a byline (Authory's model).** Not refused, not decided: whether it ships, and in
  which tier beside the feed map ([0089](./0089-compose-elsewhere-rss-is-premium.md)), is open
  question 35.
- **Add in `--press`.** Refused: two fuchsia fills on one screen.

## Consequences

- A server route probes and extracts a URL for a portfolio. It shares the feed map's resolve path
  rather than adding a second fetcher.
- Byline matching produces suggestions, never assignments. Contently's and Muck Rack's namesake
  problem is what principle 79 already prevents.
- `Link` needs the fields listed under schema-gaps *Portfolio links*.
