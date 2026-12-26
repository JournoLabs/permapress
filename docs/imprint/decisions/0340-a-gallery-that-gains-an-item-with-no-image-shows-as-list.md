# 0340 — A Gallery section that gains an item with no image shows as List, and the author is told

- **Status** — Accepted
- **Date** — 2026-12-24
- **Argued in** — no study — decided in review (code review PP-0190)
- **Supersedes** — —
- **Extends** — [0200](./0200-a-portfolio-is-named-sections.md), [0159](./0159-a-toast-reports-what-you-just-did.md)

## Context

[0200](./0200-a-portfolio-is-named-sections.md) offers Gallery only when every item in the section
has an image. It doesn't say what happens afterwards, and the check ran only when the view was
chosen. Removing an item's image, or moving an item with no image into the section, left a Gallery
with an item it couldn't be chosen with, and the public page drew initials where a picture should be.

## Decision

**When a section shown as Gallery gains an item with no image, the section switches to List and a
toast says so.** The rule is one function, `portfolioGalleryOk` in `packages/imprint`, used when the
view is chosen and after.

- **What counts as gaining one:** *No image* in Change image; Remove in the Image field; an item
  moved in from another section, by its tab or its sheet; the items of a removed section; one of the
  author's posts; a link or file whose read ended without an image; and Undo putting an item back.
- **The words.** *Photos now shows as List. Gallery needs an image on every item.* When the act has
  a toast of its own, the switch joins it: *Moved to Photos, which now shows as List. Gallery needs
  an image on every item.*
- **Unknown is not missing.** An item that hasn't loaded switches nothing. Neither does one that Add
  work is still reading: it is checked when the read ends, in the section it is in by then. That
  toast waits while another offers Undo.
- **Undo.** Undo of a section removal takes the items back out of the neighbour and shows it as
  Gallery again, unless the author has chosen another view since. The other switches carry no Undo:
  the author picks Gallery again once every item has an image.
- **It never switches back.** Adding the missing image leaves the section as List. The view is the
  author's.

## Alternatives

- **Refuse the act.** Refused: the image or the move is what the author asked for, and the view is
  the lesser choice.
- **Keep Gallery and draw the empty slot.** Refused: it makes 0200's rule true only at the moment of
  choosing.
- **Leave the item out of the public page.** Refused: published work would go missing without the
  author asking.
- **Check when the manage page opens.** Refused: the page would change a section the author hasn't
  touched, and a toast reports an act they just took (0159).

## Consequences

- A section that already held an item with no image stays a Gallery until one of the acts above
  happens in it. Another Seed client can also attest one. The public page still draws those items'
  initials.
- The switch is an ordinary edit to the section, so it counts as an unpublished change until Publish.
