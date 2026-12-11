# 0204 — Banner styles are generative and differ by kind: six for publications, six for identities

- **Status** — Accepted
- **Date** — 2026-10-16
- **Argued in** — no study — decided in review. Drawn in
  `prototype/permapress-imprint-empty-banners-generative.html` (the twelve styles),
  `prototype/permapress-imprint-empty-banners-sketches.html` (the variations and the approaches set
  aside) and `prototype/permapress-imprint-empty-banners-app.html` (the picker on manage).
- **Supersedes** — [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md)'s style table, and
  its *patterns are drawn at a fixed pixel scale* rule. The rest of 0203 stands: the owner's accent
  only and no second hue, Tint by
  default, variation from the seed uid, a photograph replaces the style, `bannerStyle` is sealed,
  never a wallet address.

## Context

0203 shipped Tint and named four styles beyond it: Solid, Ruled, Endpaper and Fingerprint. In
review they were too plain. Ruled and Endpaper repeat every few centimetres, and nothing in the set
covered the band with form at more than one scale.

The review asked for styles that are fractal or at least non-repeating across the full band, drew
candidates from generative art and print history, and then split them by kind. Principle 03 already
gives the two kinds different shapes: circles sign, squares contain. The banner can carry the same
split: constructed forms behind a publication's square mark, drawn and organic forms behind an
identity's circle. The split is a second cue, not the only one. The mark's shape, the URL and the
head already say which kind of page this is.

## Decision

**When the seed has no `coverImage`, the banner is Tint or one of six generative styles for its
kind. Publication and identity offer different sets.**

| Value | Kind | Name | What it draws | Reference |
| --- | --- | --- | --- | --- |
| `tint` | both | Tint | The accent at 14% on paper. **Default.** | — |
| `guilloche` | publication | Guilloche | Two families of wave lines whose phase shifts line by line, so they cross and weave; a slow third wave swells the weave. | Rose-engine engraving on banknotes and certificates |
| `truchet` | publication | Multi-scale Truchet | A quadtree of squares from 160 to 20 frame units, each carrying a pair of quarter-arcs. | Truchet (1704); Carlson, *Multi-Scale Truchet Patterns* (2018) |
| `penrose` | publication | Penrose | A P3 rhombus tiling cut at a uid-chosen place and angle. Aperiodic. | Penrose (1974), by Robinson-triangle subdivision |
| `halftone` | publication | Halftone | A 45° dot screen whose dot size follows fractal noise. | AM halftone screening |
| `voronoi` | publication | Voronoi | Cells around noise-thinned sites, filled at three strengths. | Voronoi (1908) |
| `lsystem` | publication | L-system plants | Bracketed L-system shrubs rising from the lower edge. | Lindenmayer (1968); Prusinkiewicz and Lindenmayer (1990) |
| `swirl` | identity | Swirl | Marbled stripes turned by four to six vortices with a smooth falloff. | Jaffer, *Mathematical Marbling*; ebru |
| `contour` | identity | Contour | Contour lines over fractal noise, every fifth heavier as an index contour. | USGS survey maps; Perlin noise |
| `ridgelines` | identity | Ridgelines | Seventeen stacked plots, each hiding the one behind it. | Saville, *Unknown Pleasures* (1979) |
| `stipple` | identity | Stipple | Dots on a jittered grid, kept by hill-shading a fractal surface. | Stipple engraving; hedcut portraits |
| `stone` | identity | Stone | Ringed ink drops, each pushing every earlier drop aside. | Ebru battal |
| `packing` | identity | Circle packing | Circles grown until they touch, largest size set by noise. | Random sequential packing |

L-system plants are the one grown form in the publication set, placed there by the product owner.

Rules every style keeps:

- **One accent.** Every mark is the owner's accent (0087 for publications, `identityColor` for
  identities) at an opacity, on a ground of the accent at 7%. No second hue, and so nothing enters
  the seal or press bands.
- **Seeded from the uid alone.** Each style seeds its random numbers and noise from the normalised
  seed uid and the style's value, so changing style draws a new pattern and one record always draws
  one band per style.
- **Drawn on a 1200 × 160 frame and scaled to cover the band, anchored left.** At 120 or 100px
  the pattern is drawn smaller; wider than 1200px it is drawn larger and the top and bottom are
  cropped. This replaces 0203's fixed pixel scale: a fractal does not have one scale to keep.
- **A calm lower edge.** The lower half of every band fades to its ground, to 92% at the bottom
  edge, so the mark and portrait overlap a quiet surface. 0037's overlap is unchanged.
- **A value of the wrong kind or an unknown value draws `tint`.** A publication sealed with
  `swirl`, say, is a mistake by some client, and the safe band is the default.
- **The drawing is typesetting; the value is the record.** `bannerStyle` is sealed. How a style is
  drawn is Imprint's, like the theme: the reference implementation is the band renderer in
  `@permapress/imprint`, and changing how any style draws moves the theme version in the render key
  ([0136](./0136-render-key-includes-the-publication.md)). Another Seed client that does not
  implement a style draws `tint`.
- **Weight.** Each band ships as one inline SVG. Measured on the generative page at desktop width,
  uncompressed: Truchet 15 KB, Halftone 33 KB, Ridgelines 35 KB, Contour 45 KB, Penrose 48 KB, Circle
  packing 65 KB, Stipple 66 KB, Stone 69 KB, Guilloche 75 KB, Swirl 108 KB, L-system plants 123 KB,
  Voronoi 138 KB. No band may ship above 80 KB uncompressed. The four above it (Swirl, L-system
  plants, Voronoi, and Guilloche at the margin) must be brought under before they ship, by sampling
  curves by curvature, coarser coordinates, or fewer elements. A style that cannot get under the
  budget without losing its character does not ship, and its value draws `tint`.

On manage, the empty banner slot offers Tint and the six styles for the record's kind, as
thumbnails drawn from the owner's uid and accent (0203's picker; drawn in the click-through).

## Alternatives

- **Keep 0203's four.** Refused in review: too plain, and two of them repeat visibly.
- **One shared set for both kinds.** Workable, but it throws away a free second cue for the kind of
  page, and the shared set mixed certificate engraving with marbling in one menu.
- **Marbled as first drawn.** Its combs pushed ink by λ/(d+λ), which has a cusp at the comb line,
  so every crest came to a point. Swirl uses a Gaussian falloff. Wave, Smoothed and Feathered were
  drawn; Wave was the runner-up, and Feathered repeats.
- **Flow field.** Refused: it is the Art Blocks look, which is what 0036's *never from a wallet
  address* was protecting against, and at 117 KB it is heavy.
- **Apollonian gasket.** Promising and light (17 KB), but some seeds land on one or two very large
  circles and look empty. It can return when its crop rule is fixed.
- **Reaction-diffusion.** Striking, but hundreds of milliseconds per band, too slow for the manage
  picker's live thumbnails.
- **Interruptions, Schotter, Sierpinski, Hilbert curve.** Drawn and set aside: thatch, a visible
  grid, a logo-like triangle, and repeating blocks.

## Consequences

- `bannerStyle` gains the thirteen values above; `solid`, `ruled`, `endpaper` and `fingerprint` are
  retired before they were ever sealed. See [`schema-gaps.md`](../schema-gaps.md).
- The band renderer in `@permapress/imprint` returns SVG for the generative styles, not inline CSS.
  It needs the kind as an input (it already takes it) to resolve a wrong-kind value to `tint`.
- The renderer needs tests for determinism per style, for the wrong-kind fallback, for colour (only
  the accent), and for the weight budget at desktop width.
- The manage picker renders seven thumbnails live. In the prototype, in a desktop browser, each
  style draws in under 12 ms except Circle packing (about 35 ms). The thumbnails should still be
  drawn once per uid and reused.
- Until `bannerStyle` can be sealed, every empty banner still draws `tint` and the picker is not
  shown (0203).
