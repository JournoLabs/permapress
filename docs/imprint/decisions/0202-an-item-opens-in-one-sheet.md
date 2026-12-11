# 0202 — A portfolio item's controls open in one right-hand sheet. One item at a time

- **Status** — Accepted
- **Date** — 2026-10-14
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-work-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0098](./0098-post-details-is-a-guest.md), principles 13, 20, 43

## Context

The first click-through edited items in place: a row expanded into its fields, and a row that
couldn't be read showed *Save title* and *Drop a PDF* inline. With two such rows on screen, two sets
of controls competed and it was unclear which belonged to which. Each row also had its own ⋯ menu.

Raindrop opens a selected bookmark's edit panel on the right; Linear and Notion open the selected
item in a side panel. Imprint already has that surface: [0098](./0098-post-details-is-a-guest.md)'s
Details sheet, a right-hand paper sheet with the same motion as Runs and the record panel.

## Decision

**Selecting a row opens that item in a right-hand paper sheet (0098's). Only one item is open at a
time. Rows carry no controls: they state the item and its state.**

- **The row** shows the slot, the facts, the title, the note, and one state fact on the right:
  *Copy saved {date}*, *File kept*, *Link only*, *Version {n} pinned*, *Needs a title or PDF*,
  *Needs a PDF* (principle 13). The selected row is wash with a 2px ink rule on its left. Rows keep
  their drag handle. No per-row ⋯ menu.
- **The sheet**, top to bottom:
  - the section it's in, and ×;
  - the media, when there is any; the title; the facts line;
  - for a page that couldn't be read, the fact, *Title as it ran* and *Save title*, and *Drop a PDF…*;
  - otherwise **Details**: Title, Outlet, Date published, Your role, Kind, Note (hairline fields,
    principle 43), and Image (*Replace*, *Remove*);
  - **Saved copy**: its state, *Open*, *Take again*, and the original address;
  - **In this portfolio**: Section, *Feature* / *Remove from Featured*, *Move up*, *Move down*;
  - *Remove from portfolio*.
- **Edits apply as they are typed**; the row's title follows. They stay on the device until Publish.
- **Remove** closes the sheet and leaves a one-line row with *Undo* (principle 20). The item leaves
  the public page at the next Publish.
- **Closing:** × or Escape. Selecting another row replaces the sheet's contents.
- **Publish stays visible.** From 1000px the page narrows beside the 420px sheet; below 1440px the
  app sidebar collapses while the sheet is open. Below 1000px the sheet covers the page.

## Alternatives

- **Inline editing, one row open at a time.** Considered in review. It removes the competing
  controls but still pushes the list around as rows open and close, and the item's actions still
  need a menu.
- **A modal per item.** Refused: it hides the list the author is working through.
- **Per-row ⋯ menus beside the sheet.** Refused: two places for the same actions.

## Consequences

- One `PortfolioItemSheet`, sharing 0098's sheet frame. The sheet is a guest of the page, not a
  route.
- Keyboard: rows are focusable; Enter or Space opens the sheet, Escape closes it.
- Can't-read rows depend on the sheet for their fix, so the row's state fact must be specific enough
  to say what is needed.
