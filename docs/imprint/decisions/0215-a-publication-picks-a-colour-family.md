# 0215 — A publication's colour comes from its uid, or from a family its owner picks. The uid sets the shade

- **Status** — Accepted; *What is sealed* (the resolved hex) and *Identities and portfolios — Not
  covered* **superseded by [0216](./0216-colour-comes-from-the-uid.md)**
- **Date** — 2026-10-21
- **Argued in** — no study — click-through `prototype/permapress-imprint-manage-head-app.html`
- **Supersedes** — in [0087](./0087-accent-derived-from-seed-uid.md), *An optional sealed `accent`
  (enum `0–5` or the hex) may be added later*. Answers open question 11.
- **Extends** — [0087](./0087-accent-derived-from-seed-uid.md), [0011](./0011-reserve-hue-band.md),
  [0090](./0090-press-is-fuchsia.md), [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md),
  [0214](./0214-manage-draws-the-public-head.md)

## Context

0087 gave every publication one of six audited colours, picked by hashing its seed uid, so the host
could draw marks and kickers before a picker existed. It left room for a sealed `accent` and never
added one: `resolvePublicationAccent(seedUid, data.accent)` honours a value, but the Publication
schema has no field to hold it. The owner can't change the colour.

Since 0203 that colour is the whole banner when there is no photograph, so the product chooses the
largest thing on the page for every title without a cover. Principle 41 says it should not. Open
question 11 asked whether six colours is a ceiling or a gap to fill with a picker.

The derived colour has a property worth keeping: it belongs to the record. Two renderers of one seed
draw it the same, and it never changes. The banner styles work the same way (0204): the owner picks
the style, and the uid draws the variation.

A free colour choice was refused in 0203. Any hex can land in the seal's band (190–225) or the
press band (275–310), and the white initial on a mark loses its audited contrast.

## Decision

**A publication's colour is its uid's colour by default. The owner may pick one of nine families
instead. The exact shade inside a family comes from the uid, so two titles that pick the same family
get different shades of it.**

### The families

Each family is a fixed OKLCH lightness and chroma over a hue range. Every hue in every range was
checked: inside sRGB, outside both reserved bands by HSL hue, and at least 5:1 against a white
initial.

| Value | Name | L | C | Hue range (OKLCH) | Lowest contrast with white |
| --- | --- | --- | --- | --- | --- |
| `crimson` | Crimson | 0.545 | 0.20 | 4–16 | 5.50 |
| `rust` | Rust | 0.53 | 0.14 | 27–41 | 5.59 |
| `amber` | Amber | 0.54 | 0.11 | 55–71 | 5.16 |
| `olive` | Olive | 0.414 | 0.092 | 114–138 | 8.33 |
| `green` | Green | 0.526 | 0.10 | 150–170 | 5.07 |
| `teal` | Teal | 0.52 | 0.08 | 178–194 | 5.26 |
| `violet` | Violet | 0.504 | 0.20 | 274–290 | 6.31 |
| `plum` | Plum | 0.50 | 0.15 | 340–352 | 6.49 |
| `stone` | Stone | 0.414 | 0.012 | 45–125 | 8.60 |

Plum stops at 340 because below it the HSL hue enters the press band. Stone's range is wide because
at its chroma the hue only warms or cools the grey.

### The shade

`u = fnv1a(normalisedUid + ':' + family) / 2^32`, using 0087's normalisation. The hue is
`lo + u × (hi − lo)`, converted from OKLCH to an sRGB hex. One uid has exactly ten possible colours:
its 0087 colour and one shade per family.

### What is sealed

`accent` on Publication: the resolved hex, lowercase `#rrggbb`. A client without this palette still
draws the right colour from the record. `resolvePublicationAccent` accepts a sealed hex only if it is
one of the ten colours that uid can have, and draws the 0087 colour otherwise. It still accepts
0087's index and six hexes. Families are never edited once shipped; a retired family stays in the
check so sealed colours keep drawing.

Absent is the 0087 colour. **This title's colour** in the picker is that same colour. Once a family
has been published, choosing **This title's colour** seals the 0087 hex, because Seed can't clear a
property ("Change request: a way to clear a property, starting with Image").

### The picker

The picker is a **Colour** row at the top of 0214's Style popover, above the band styles. It shows
**This title's colour** first, then the nine families. Each swatch is this title's own shade, never a
generic sample, so what the owner picks is what readers get. Hovering or focusing a swatch redraws
the band and the mark; leaving restores the picked one. The row ends with one line: *The exact shade
comes from this title's uid.*

With a photograph the band has no Style chip, but the colour still shows on the mark, in reader cards,
in directory rows and on share images. So with a photograph the chip is **Colour**, and it opens the
popover with the Colour row only. At the phone setting it sits beside the folded **Photo** chip.

The colour is not locked. Changing it is an edit like any other and reaches readers at Publish.

### Identities and portfolios

Not covered. Their colour is `identityColor(name)`, so a rename already recolours them (open question
36). A picker over a colour that changes on rename would not hold. Open question 36 comes first; then
the same shape — the record's colour or a family — with an identity palette.

## Alternatives

- **Fixed swatches: the six, or the nine centre hexes.** Simpler, and one audit per colour instead of
  per range. But every title that picks Green is the same green, and the colour stops being the
  record's. The uid shade costs one hash and a range audit, done above.
- **The family is sealed and every renderer derives the shade.** Each Seed client would have to
  implement this palette and the OKLCH conversion to draw a colour. Sealing the hex keeps the value
  readable without the palette; checking it against the uid keeps it honest.
- **Any colour, or a hue slider clamped outside the reserved bands.** Refused in 0203 and here: a
  slider at fixed lightness still leaves the audited set, and a brand colour has an outlet already in
  the logo (open question 11's answer).
- **Leave it derived.** The product keeps choosing the largest thing on every page without a cover,
  against principle 41.
- **Lock the colour once chosen (0012).** Nothing depends on the colour staying put; a reader card's
  kicker changing colour after a Publish misleads no one.

## Consequences

- Publication gains `accent` (text) in `packages/app/seedSchema.json`, schema v5, with a migration.
  Identity and Portfolio do not.
- `@permapress/imprint` gains `PUBLICATION_ACCENT_FAMILIES`, `familyAccent(seedUid, family)` and an
  OKLCH-to-hex helper, and `resolvePublicationAccent` gains the sealed-hex check. Tests: every hue in
  every range against gamut, both bands and 5:1; determinism per uid; a foreign hex falls back.
- Every app surface that calls `pubAccentFromSeed` directly moves to
  `resolvePublicationAccent(seedUid, data.accent)`: the publication and portfolio list items, the
  feed map and its pipeline rows. `apps/site` and `@permapress/reader` already call it.
  `PortfolioEditHeader` and `PortfolioListItem` use the publication accent for a portfolio, against
  0212; the first goes with 0214, the second moves to `identityColor`.
- A colour change is a new version of the title, so the masthead version in the render key moves
  (0211) and cached pages under it are rebuilt. The theme version does not move.
- Open question 11 closes: nine families is the ceiling, and the logo stays the way out for a brand
  colour.
- The six 0087 colours are not all inside a family's range at the family's lightness and chroma. A
  title that never picks keeps its exact 0087 colour; nothing already published changes.
