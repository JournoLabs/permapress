# 0279 — A banner's focal point and scale are sealed as `coverFocal`, on every kind of head

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0072](./0072-banner-keeps-source-and-focal-point.md), [0212](./0212-portfolio-banner-styles.md),
  [0214](./0214-manage-draws-the-public-head.md)

## Context

0072 decided that the banner keeps its source photograph and the author sets a focal point in the
live slot, with pan and a little scale. It named the field it needed, `coverFocal`, for Identity and
Publication, and the adjuster waited on it. Portfolios came later (0212) with the same band, drawn
by the same `HeadBand`, and every band was still drawn at `50% 50%`.

## Decision

**Schema v8 adds an optional text `coverFocal` next to `coverImage` and `bannerStyle` on Publication,
Identity and Portfolio. It holds `x y scale`: x and y in 0–1, scale in 1–1.5.**

- Drawn as `object-fit: cover; object-position: x% y%` and, above 1, `transform: scale(s)` with
  `transform-origin` at the same point. The photograph's point (x, y) then sits at (x, y) of the band
  at every band height and width and every scale, so one value serves the 160, 120 and 100px bands,
  a premium height and the share card.
- Absent, unreadable or out of range: values are clamped, and anything that isn't two or three
  numbers is the centre at 1. No schema enum, as with `bannerStyle`.
- The written form rounds x and y to three places and scale to two (`0.5 0.083 1.32`).
- **Adjust** is drawn as the manage-head click-through drew it (0214): a chip on the band when there
  is a photograph, an item in the Photo menu at the phone setting, an ink edge on the band while it
  is open, and Reset and Done in place of the band's chips. Scale is added beside them, which the
  click-through left out. Dragging the band moves the photograph under the pointer; the arrow keys
  move it 10px (40 with Shift); the slider, the wheel, and + and − scale it. Done or Enter keeps the
  point, Escape puts back the one Adjust opened on, and Reset is the centre at 1. The head draws each
  change at once and the value is written after a 400ms pause, so Publish carries it like any other
  head field.
- A new photograph is set back to the centre. The old point was part of the old photograph.
- x and y stay in 0–1, which keeps the band covered at any scale. The adjuster cannot show paper
  behind the photograph.

## Alternatives

- **A crop library** (react-easy-crop, Cropper.js, react-image-crop, react-avatar-editor). Each
  stores or bakes a rectangle at one aspect ratio, which 0072 refused, and draws its own frame over
  the image instead of letting the author work in the band.
- **A focal-point picker** (`@wordpress/components`' FocalPointPicker, `@lemoncode/react-image-focal-point`).
  The right stored value, but a dot on a thumbnail rather than the band, no scale, and a dependency
  for about a hundred lines of pointer and key handling.
- **Two numbers now, scale later.** Kept as the format's fallback (two numbers read as scale 1), but
  0072 asked for scale and the third number costs nothing.
- **Separate properties for x, y and scale.** Three writes and three diff rows for one gesture.

## Consequences

- `@permapress/imprint` gains `coverFocal.ts`: parse, format, the CSS, and the pan arithmetic.
  `HeadBand` draws the public cover as an `<img>` (it was a CSS background) so both covers take the
  same CSS. The share card reads the same value.
- Changing the point moves the masthead version, not the theme version (0136): it is record data.
- The share card's URL is keyed by the head version uid (0206). A patch Publish keeps that uid, so a
  changed point, like any other patched head field, reaches a card a platform has already fetched
  only when the platform fetches it again.
- The `coverFocal` gap in [`schema-gaps.md`](../schema-gaps.md) closes.
