# 0317 — A portfolio opens its record from *History* at the right of its head. The panel is titled *History* and prints no seal

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review, with the canvas *Portfolio History control*
- **Supersedes** — in [0280](./0280-the-seal-leaves-the-name-on-public-pages.md): *A portfolio's
  dateline opens the record panel. With Dates under the name set to None it reads The record*, its
  Details subtext, and *The record panel keeps the seal* for the panel's heading

## Context

0280 took the seal off the portfolio head, which left the dateline as the only way into the record
panel. So that a portfolio with *Dates under the name* set to *None* still had a way in, the line
reads *The record*. Readers don't know what that means. *Record* is our word for an attestation and
its bytes; on a page about someone's work it reads as a legal or medical file, and nothing about it
says it opens anything.

Two other ways in were considered: the portfolio's name as the control, and an icon at the right of
the head.

The panel's heading was the seal and *Published*. Once the seal left names, the heading was the last
place a public page printed the glyph. A seal above a list of dates and proofs marks nothing that the
blue proofs under it don't already mark.

## Decision

**A portfolio's head prints *History* at the right end of the mark row, and it opens the record
panel.**

- **The control.** A history glyph (a clock face with a turning arrow, 17px, stroke) and the word
  *History*, 13.5px semibold, `--ink-3`, `--ink` on hover. Below the `sm` breakpoint the word is
  hidden visually and stays the button's name. The button is at least 44 × 44px. It is never blue
  (principle 08) and never the seal.
- **Its place.** The right end of the row that holds the mark, 12px below the band, where manage
  draws its actions (0214). Manage draws no History control, because manage has no record panel.
- **The dateline** still opens the panel when *Dates under the name* is *Published* or *Both*. With
  *None* no line is printed under the description. Details' subtext reads *With None, no dates show
  under the description. Readers open every date from History either way.*
- **The panel is titled *History*,** for posts and portfolios, and its heading prints no seal. The
  section label that read *History* above the timeline becomes a bare hairline. The proofs keep
  `--seal`; principle 84 is unchanged.
- **Public pages now print no seal glyph anywhere.** The authoring app keeps it (0280). `Seal` stays
  exported from `@permapress/reader` for the app.
- **A post page is unchanged** apart from the panel's title: its dateline opens the panel (0094).

## Alternatives

- **The portfolio's name opens the panel.** Refused. Everywhere else a name goes somewhere: the
  author's name opens the identity and the title's name its index (0094). A heading that opens a
  panel looks like any other heading, so nobody finds it.
- **The control on the name's line.** Refused. The name wraps on a phone, and the control would move
  with it. The mark row doesn't wrap.
- **An icon alone at every width.** Refused on wide screens. A clock glyph is read as *recent*,
  *schedule* or *history*; the word settles it where there is room.
- **Keep *The record*, or rename it (*Publishing record*, *Versions and proof*).** Refused. Any
  label in that line still reads as a date or a note, not a control, and it puts a line under the
  description that an author who chose *None* asked not to have.
- **Keep the seal in the panel's heading.** Refused. It was the last seal on a public page and marked
  nothing the proofs don't.

## Consequences

- `PortfolioHeader` draws the control into `HeadMarkRow`'s `actions` slot when it has `record`, and
  drops the *The record* branch. `PortfolioDetailsSheet`'s subtext changes.
- `RecordPanel` and `PortfolioRecordPanel` title their heading *History* and no longer import `Seal`.
  `record-panel-title` stays the heading's id.
- 0280's principle 16 text (*the record panel carries the attestation*) still holds: the attestation
  is in the panel's proofs.
- Publication and identity heads have no record panel (0054, 0062) and get no History control.
- [Open question 47](../open-questions.md) narrows: on public pages the question is only whether a
  mark returns at all.
