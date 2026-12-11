# 0072 — The banner keeps its source. The author sets a focal point in the live slot

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — no study — decided in review. Raised in studies 09 §03, §10; 11 §15; 12 §12; 14 §07
- **Supersedes** — study 09 §03's "anchored centre" as the only setting. Centre remains the default.
  [0036](./README.md) and [0037](./README.md) stand.

## Context

Study 09 specified a 3:1 crop at `object-fit: cover`, anchored centre, and left the tool unbuilt.
A phone photograph uploaded as a banner therefore produces a centre strip of whatever was in the
middle of it. That crop now embarrasses four surfaces: the in-app identity page, the identity
form, the public identity page, and the public publication page.

The study offered a fork: a cropper, or a stated minimum. The minimum is a support burden. The
forms study refused to invent a cropper it did not have, and wrote the honest helper instead:
*Shown as a 3:1 strip from the centre.*

The display is not 3:1. The banner is a **fixed height** — 160px, 120 below 900px, 100 on a
phone — because a true 3:1 band on a wide monitor pushes the name below the fold. On a 720px
column the window is about 4.5:1; wider, closer to 7:1. Premium may change the height
([0057](./0057-premium-restyles-this-page.md)). A bitmap cropped to 3:1 is the wrong crop again
the moment the slot is not that ratio.

## Decision

**The banner keeps the original photograph. The author sets a focal point. The product does not
choose what the largest thing on the page shows.**

- Store the source bytes in `coverImage`. Persist a focal point next to them — two numbers in
  0–1, applied as `object-position` under `object-fit: cover`. Do not store a cropped derivative.
- Centre is the default, as study 09 specified. An image that already fills the band needs no
  adjustment.
- **Adjust** is optional and happens **in the live slot** — the same 160px band, with the mark
  still sitting on the lower edge. Pan, and a little scale. No rotation, no filters, no
  aspect-ratio picker, no second canvas.
- A theme that changes banner height reuses the same focal point. It does not get a second crop.
- Until the adjuster exists, the helper copy stays honest: the page will show a centre strip.
  A stated minimum ("please upload 1500×500") is not a substitute.

The portrait is a different crop and is not decided here.

## Alternatives

- **A 3:1 cropper in a modal.** Rejected: the displayed window is not 3:1, and a baked rectangle
  dies the first time the height steps or premium restyles the header.
- **A stated minimum.** Rejected in study 09 §03: authors upload the phone photograph anyway,
  then file a ticket about the shirt.
- **Centre crop only, no adjuster.** Rejected: a centre crop the author cannot touch is the
  product deciding the largest thing on the page, which is the thing principle 18 exists to
  stop.
- **Smart / saliency crop as the answer.** Rejected as a replacement. A default the author can
  override is fine; a model that keeps a lamp and cuts a face is not.
- **Focal point held by PermaPress, like a theme.** Rejected: two renderers of the same sealed
  head should show the same subject. A focal point is which part of the photograph *is* the
  photograph, not typesetting.

## Consequences

- Needs a field the seed can seal, on Identity and on Publication. See
  [`schema-gaps.md`](../schema-gaps.md).
- Open question #15 in [`open-questions.md`](../open-questions.md) is closed.
- Principle 41.
- The adjuster is not drawn. It is built against this record, in the band study 09 already
  specified, not as a study of photo editors. Study 14's dashed well remains refused.
- [0052](./README.md) still copies media bytes on first render. The focal point travels with
  the head, not with a derivative in the object store.
