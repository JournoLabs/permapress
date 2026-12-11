# 0208 — On portfolio manage, Details is a guest. The page is the work

- **Status** — Accepted; the sheet's Cover image and Logo, *Selecting … the mark in the head opens it
  too*, and the refusal of *the head edited in place* **superseded by
  [0214](./0214-manage-draws-the-public-head.md)**
- **Date** — 2026-10-17
- **Argued in** — no study — click-through `prototype/permapress-imprint-portfolio-details-app.html`; decided in review
- **Supersedes** — principle 42 (*the page is the form*) and [0073](./0073-page-is-the-form.md), for
  portfolio manage only
- **Extends** — [0098](./0098-post-details-is-a-guest.md), [0201](./0201-manage-shows-one-section-at-a-time.md),
  [0202](./0202-an-item-opens-in-one-sheet.md), principles 43, 82

## Context

Portfolio Phase 2 put the tab strip and the current section under the head and left the head fields
(Name, Description, Website, Logo, Cover Image) unchanged below them
("Spec: Portfolio — sections, clips and saved copies"). The author comes to this screen to work
on clips. The fields are set once and rarely changed, yet they take a full-width form under every
section, and with the item sheet open they compete with it for attention.

0073 and principle 42 made publication and identity manage the form because those pages *are* the
public head. [0188](./0188-manage-pages-offer-preview.md) found that this never shipped as drawn:
the head fields sit in a `max-w-2xl` form, not in a typeset head, and Preview is now where the author
sees the head as strangers will. On portfolio manage the work is the page. 0098 met the same problem
on the post editor (*the envelope precedes the document and reads as the product*) and moved the
envelope into a Details guest.

## Decision

**On portfolio manage, the portfolio's own fields live in a Details sheet. The page under the head is
the work: the tab strip and one section.**

- **The control** is 0098's: a quiet ink word, *Details*, in the head slot after Preview and before
  the estimate and Publish. Selecting the name or the mark in the head opens it too.
- **An unnamed portfolio** says *Untitled portfolio* in the head with *Add a name* under it, which
  opens Details with Name focused.
- **The sheet** is 0202's frame: the same 420px right-hand paper aside, not modal, with the same
  narrowing of the page and the sidebar. Top to bottom:
  - *This portfolio*, and ×;
  - Name, Description, Website, as hairline fields (principle 43);
  - Cover image and Logo, the image fields the item sheet uses.
- **Edits apply as they are typed**; the head's name and mark follow. They stay on the device until
  Publish, like every other field on the screen.
- **One sheet at a time** (principle 82). Opening Details closes an open item; selecting a row
  replaces Details with that item. × or Escape closes.

Publication and identity manage are unchanged. Their head is most of the page, and 0073 still
holds there.

## Alternatives

- **The head edited in place** (banner, mark and name as fields drawn like the public head). 0188
  calls this the better end state for publication and identity. Here it puts the largest image on
  the page above work the author came to edit, on every visit. Preview already typesets the head.
- **A settings route or a *Settings* tab.** A second page for the same record (0073). The tab strip
  is for sections (0201).
- **A modal.** Refused for items in 0202 because it hides the list. The same holds here.
- **Leave the fields under the section** (Phase 2). Two forms on one screen; the author scrolls past
  the head fields to reach the end of a section, or past the section to reach the head fields.
- **The cover with the logo laid over it, as the public head draws them.** Deferred until the banner
  styles settle (0207, proposed). Preview shows the composed head meanwhile.

## Consequences

- `PortfolioEditForm` renders in `PortfolioDetailsSheet`, not under `PortfolioManage`.
- The page owns which sheet is open. `PortfolioManage` closes the item sheet when Details opens and
  asks the page to close Details when a row is selected.
- `PublishHeadActions`' `onDetails` is no longer post-editor only.
- Principle 42 gains a sentence naming the exception; principle 82 names Details as the other
  occupant of the sheet.
