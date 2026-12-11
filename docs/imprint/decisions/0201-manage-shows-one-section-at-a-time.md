# 0201 — Portfolio manage shows one section at a time. Tabs appear at two; 0038 governs published pages

- **Status** — Accepted
- **Date** — 2026-10-14
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-work-app.html`; decided in review
- **Supersedes** — the scope of [0038](./README.md) (*No tabs on a detail page*), narrowed to
  published pages
- **Extends** — principles 07, 42, 43; [0200](./0200-a-portfolio-is-named-sections.md)

## Context

The first click-through stacked every section on the manage page, each with its add field, view
switch and rows, plus Featured above them. Each part held up on its own; together they were
overwhelming. Review asked for one thing at a time.

[0038](./README.md) and principle 07 refuse tabs on a detail page. Study 09 argued it on the public
identity page, where *Posts · Publications · About* held one real list and a paragraph the reader had
just read. A tab strip with one real tab is a heading with extra clicks. Portfolio manage is an
authoring surface whose sections are each a real list the author works in one at a time.

## Decision

**Portfolio manage shows one section at a time behind a tab strip: Featured (when it has items),
each section by name with its count, then *+ New section*. Tabs appear only when there are two or
more things to switch between. One section with nothing featured is shown alone, with *Add a
section* under it.**

- **The section name is the heading, and it is a field** (principles 42, 43): a hairline on hover,
  ink at focus. Typing renames the tab as you go. There is no *Rename* command.
- **The section head holds three things:** the name, *Add work* ([0197](./0197-portfolio-work-is-added-from-one-field.md))
  and ⋯. The ⋯ menu holds *Show on your page as* List / Grid / Gallery with a check on the current
  one, then *Move left*, *Move right*, then *Remove section*. One line under the name states the
  count, the order and *Shown as {view} on your page*.
- **Dragging a row onto a tab moves it to that section.** The sheet's Section field does the same
  for keyboards.
- **Tabs are ink:** the selected tab is ink text over a 2px ink rule. Never `--press`, never `--seal`.
- **0038 now reads: no tabs on a published page.** The public portfolio stacks its sections
  ([0200](./0200-a-portfolio-is-named-sections.md)).

## Alternatives

- **Stack every section (the first click-through).** Refused in review as overwhelming.
- **Collapse sections into accordions.** Refused: several can be open at once, which is the
  problem again, and the page jumps as they open.
- **A section list in the left column.** Refused: the app sidebar is already a left column, and two
  stacked navigations read as a settings screen.
- **Always show the tab strip, even with one section.** Refused by principle 07.

## Consequences

- `PortfolioEditPage` gains a tab strip under the head and renders one section.
- Principle 07 gains a sentence: authoring surfaces may tab between two or more real lists; published
  pages never tab.
- Featured has no name field; it is the product's slot, not a section.
