# 0214 — Manage draws the public head. The banner and the mark are edited on it

- **Status** — Accepted
- **Date** — 2026-10-21
- **Argued in** — no study — click-through `prototype/permapress-imprint-manage-head-app.html`
- **Supersedes** — in [0208](./0208-portfolio-details-is-a-guest.md): the Details sheet's *Cover image
  and Logo, the image fields the item sheet uses*; *Selecting … the mark in the head opens it too*; and
  the refusal of *the head edited in place* in its Alternatives. Decides what
  [0188](./0188-manage-pages-offer-preview.md) left open in *Restore 0073 literally … Not decided here*.
- **Extends** — [0073](./0073-page-is-the-form.md), [0072](./0072-banner-keeps-source-and-focal-point.md),
  [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md), [0204](./0204-banner-styles-differ-by-kind.md),
  [0212](./0212-portfolio-banner-styles.md), [0213](./0213-nothing-moves-because-something-loaded.md)

## Context

0073 made the manage page the public head, edited in place, so the author never has to check a
second rendering to see what readers get. 0072 put the focal-point adjuster "in the live slot", and
0203 put the banner style picker in the same slot. The click-through for 0203
(`permapress-imprint-empty-banners-app.html`) drew it: the band on top of manage, Style and Upload
photo on the band.

None of that shipped. On publication manage, `PublicationEditHeader` draws a 64px mark and the name,
with no band at all. Identity manage draws the app's own `IdentityHeader`: a band fixed at 160px at
every width, where the public page steps to 120 and 100. On both, Cover Image, Logo and Banner style
are rows in a `max-w-2xl` form under the head. Style is chosen from 44px thumbnails. To see a
photograph or a style as a reader will, the author opens Preview, and does so after every change.

0188 added Preview to cover that gap and called the head edited in place "still the better end
state". Preview is still needed for what the head can't show: the masthead, the archive, the footer
and the phone setting. But the banner and the mark are the parts of the page an author judges by
eye, and they are the parts the form can't show.

Portfolio manage drifted the same way. The public portfolio page always draws the band, with a
64px circle mark overlapping it (0212). `PortfolioEditHeader` draws a 64px rounded square, the
publication shape, in the publication accent, with no band. 0208 kept the band off this page so the
work would start near the top. Its other two reasons, a form between the head and the work and a
form competing with the item sheet, are about text fields, not the head.

The app already renders the public head. `ManagePreviewPage` mounts `PublicationHeader` and
`IdentityHeader` from `@permapress/reader` in specimen mode, passing `cover` and `mark` as local
images because they are files on the device until Publish.

## Decision

**Publication, identity and portfolio manage render the public head itself, from what the fields
hold now. The banner and the mark are edited on that head. Text stays in hairline fields: under the
head on publication and identity, in the Details sheet on portfolio.**

### The head

- The top of the manage column is `PublicationHeader`, `IdentityHeader` or the head of `PortfolioPage`
  from `@permapress/reader`, fed the same specimen data `ManagePreviewPage` builds. The band spans the manage column; the text
  column is the reader's 720px. Band height follows the reader's breakpoints (100 / 120 / 160).
- The app's `IdentityHeader`, `PublicationEditHeader` and `PortfolioEditHeader` are removed. There is one head component per
  kind, and the host and the app both draw it.
- **The seal** prints against the name only when there are no edits since the last Publish. With
  edits, the head is not the record, so it is drawn as a specimen.
- **The facts row** is the reader's: the address from the last published version (0182), never from
  unsaved fields, and the post count only once it has been read (0189). A draft has neither.
- **Actions** (Preview, the estimate, Publish, More; on portfolio, Details after Preview as in 0208)
  sit at the right of the mark row, where identity manage already puts them. The manage fact (0188's sentences) is the line under the head's facts,
  and it keeps 0213's reserved height.

### Text

- Name, Description and Website (Display name and Profile for an identity) stay hairline fields under
  the head (principle 43). The head redraws as each is typed.
- Selecting the name or description in the head focuses its field. On hover they show the hairline a
  field shows.
- Text is not edited inside the head. A 27px name needs a label, an empty state, a sentence when it is
  invalid, and a place in the tab order, and the form already has all four.

### The banner, on the band

The band carries its tools as ink chips: `rgba(15,20,25,.78)` with white type, 30px tall, inset 12px
from the band's lower right. They are always visible on manage. Hover-only tools don't exist on a
touchscreen, and a tool that appears only on hover is never found. Never `--press`, never `--seal`.

| The band holds | Chips |
| --- | --- |
| No photograph | **Style**, **Add photo** |
| A photograph | **Change photo**. **Adjust** once `coverFocal` can be sealed; **Remove** once Seed can clear a property |

At the phone setting (the 100px band), three photo chips run into
the mark, so they fold into one **Photo** chip whose menu holds Adjust, Change photo and Remove
photo. Menus open below the band, like the Style popover, because the band crops what's inside it.
Remove is ink, not red: it changes nothing public until Publish.

- **Style** opens a popover **below** the band, right-aligned to the chip, so the band stays in view.
  It holds Tint and the six styles for the record's kind (0204, 0212), each thumbnail drawn from this
  record's uid and colour. Hovering or focusing a thumbnail draws that style in the band; leaving the
  popover restores the picked one. Selecting one picks it. Like every field it stays on the device
  until Publish, and the popover's last line says which style readers see now. Escape or a click
  outside closes it, and focus returns to Style.
- **Add photo** and **Change photo** open the file picker. The photograph appears in the band at once,
  cropped as the reader's band crops it.
- **Adjust** is 0072's adjuster, in this band: drag to pan, arrow keys move the point by 2% (10% with
  Shift), a little scale. The chips become **Reset** and **Done**. The mark and the name stay where
  they are.
- **Remove** brings back the sealed style (0203).
- Until `coverFocal` is sealed, the band shows the centre of the photograph, which is what readers get.
  0072's helper sentence (*the page will show a centre strip*) goes: the band on the page shows the crop.

### The mark, on the mark

A 28px round ink chip sits on the mark's lower-right edge: **Add logo** / **Change logo** on a
publication or portfolio, **Add portrait** / **Change portrait** on an identity (as its accessible name; the chip
shows a camera). It opens the file picker. Once Seed can clear a property, a set image opens a menu
with Change and Remove.

### The form

Logo, Cover Image and Banner style leave the form. The form is text only.

### Portfolio

The head goes above the tab strip, as on the public page, and carries the same chips. The rest of
0208 stands: the page under the head is the work, and Name, Description and Website are fields in
the Details sheet, not under the head. Selecting the name or description in the head opens Details
with that field focused; 0208's *Add a name* line under an unnamed head does the same. The Details
sheet has no image fields.

The head costs the work its place near the top: the tab strip starts about 200px lower than under
`PortfolioEditHeader`. That is where a reader finds it on the public page.

## Alternatives

- **Leave it as shipped, with Preview.** Every image change is a round trip through a full-viewport
  guest, and style is judged from 44px thumbnails.
- **Name and description edited inside the head.** Rejected for the reasons under *Text*. Focusing
  the field from the head gives the direct path without losing the label.
- **Tools on hover only, as the 0203 click-through drew them.** Rejected: no hover on touch, and the
  only way to find a hidden tool is to already know it's there.
- **The style popover over the band, as the 0203 click-through drew it.** Rejected: it covered the
  thing being chosen.
- **An app-only copy of the head.** That is the drift 0073 refused, and it has already happened once:
  the app's `IdentityHeader` holds 160px at every width.
- **0188's B, Edit | Read in place.** Already rejected there. It swaps the form for the page; this
  record makes the page the form.
- **Portfolio images in the Details sheet, as a 100px composed head** (this record's first draft).
  The author still saw the head only at one width, in a sheet, while the page kept a mark of the
  wrong shape. It kept the drift instead of removing it.
- **Portfolio keeps `PortfolioEditHeader` and no band** (0208). The work starts higher, but manage and
  the public page disagree on the mark's shape and colour and on whether there is a band.

## Consequences

- `PublicationHeader` and `IdentityHeader` in `@permapress/reader` gain three optional slots:
  `bandTools`, `markTool` and `actions`. `apps/site` never passes them. The reader package does not
  import app code; the app passes the chips in.
- `PortfolioPage` in `@permapress/reader` exports its head as `PortfolioHeader` so the app can mount
  it alone, with the same three slots. `PortfolioDetailsSheet` holds the three text fields only.
- `BannerStyleField` and `FormFieldBannerStyle` move from the form into the Style popover. The image
  rows leave `PublicationEditForm`, `IdentityForm` and `PortfolioEditForm`.
- The reader headers apply `coverFocal` as the cover's position when it ships. They hard-code
  `50% 50%` today.
- Remove waits on "Change request: a way to clear a property, starting with Image"; Adjust waits on the
  `coverFocal` schema gap. Neither chip is drawn before then.
- Principle 42 gains a sentence: on manage the head is the reader's head, and images are edited on
  it. Its portfolio exception narrows to the text fields. 0188's Preview stays, for the masthead, archive, footer and phone.
- 0213 holds: the head reserves its height while the name loads, so the form under it does not move.
