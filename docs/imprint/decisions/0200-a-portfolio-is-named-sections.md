# 0200 — A portfolio is sections the author names. Each section's view is the author's; readers get section links, not a switcher

- **Status** — Accepted
- **Date** — 2026-10-14
- **Argued in** — no study — proposal `prototype/permapress-imprint-portfolio-links.html`, click-through
  `prototype/permapress-imprint-portfolio-work-app.html`; decided in review
- **Supersedes** — —
- **Extends** — principles 02, 07, 14, 20; [0038](./README.md), [0188](./0188-manage-pages-offer-preview.md)

## Context

[0188](./0188-manage-pages-offer-preview.md) gave portfolio manage a Preview but left the public page
itself open: *the Work list in the mockup is a proposal for that page, not part of this record*. A
reporter who also photographs wants their clips as a dense dated list and their photographs as
pictures, on one page. Every product we looked at gives the owner the layout: Linktree per
collection (Stack, Grid, Carousel, Showcase), Raindrop per collection, Notion per view. Viewer-chosen
views only appear in personal libraries, never on a public portfolio.

## Decision

**A portfolio is an ordered list of sections. The author names each one. Each section has its own
view, set once by the author. The public page stacks the sections; readers jump between them and
never change how they look.**

- **Names are the author's.** A new portfolio starts with one section named *Work*. A new section
  starts unnamed, with a few ideas under the field (*Reporting, Features, Essays, Columns,
  Photography, Radio, Video, Selected work*) that drop out once used. There is no fixed list.
- **Three views:**
  - **List** — the default, because most clips are words. Grouped by year when ordered by date, with
    a locked 72px slot (principle 02).
  - **Grid** — equal 3:2 tiles, three across, then two, then one as the page narrows. A tile with no
    image keeps its slot.
  - **Gallery** — equal-height rows at each image's own shape; nothing is cropped. Offered only when
    every item in the section has an image. Choosing it otherwise names the items without one.
- **Order.** Newest first by date published, until the author drags a row. The section then says
  *Your order*, with *Sort by date* to go back.
- **Featured** is a slot of up to three items above the sections, shown larger, one per row. An item
  is featured from its sheet and stays in its own section.
- **On the public page** each section is a label with a rule through it (principle 07,
  [0038](./README.md)). When there are two or more sections (Featured counts), a row of section links
  sits under the head. It sticks to the top as the reader scrolls and marks the section in view.
  The links scroll the page; they do not hide anything.

## Alternatives

- **A reader-side view switcher.** Refused: no public portfolio we looked at has one, and it puts a
  control on someone's work that only changes our layout.
- **Bento-style mixed tile sizes, masonry, carousels.** Refused: sizing tiles is a layout job;
  masonry's uneven columns make reading order unclear; a carousel hides most of the work. Featured
  covers the one real need ("make this bigger").
- **Fixed section types (Articles, Photos, Audio).** Refused in review: not everyone has a
  *Reporting*, and kinds already mix within real sections.
- **Tabs on the public page.** Refused by [0038](./README.md): each section would be hidden behind a
  click. The section links are anchors on one page.
- **View counts, *most read*.** Refused: not observable (principle 14).

## Consequences

- New `Section` model and `Portfolio.sections`, `Portfolio.featured`; see schema-gaps *Portfolio
  links*. Manual order depends on Seed list relations keeping their order, which is unverified.
- `portfolios/[id].astro` renders sections in their views; 0188's guest typesets it unchanged.
- The view control lives in the section's ⋯ menu in manage ([0201](./0201-manage-shows-one-section-at-a-time.md)),
  because it is set once and rarely changed.
- Removing a section moves its items to a neighbour; a portfolio always keeps one section.
