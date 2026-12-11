# 0212 — A portfolio's empty banner is drawn from its seed, in six styles of handled paper

- **Status** — Accepted; `identityColor(name)` as the portfolio's colour **superseded by
  [0216](./0216-colour-comes-from-the-uid.md)** (the uid, not the name)
- **Date** — 2026-10-17
- **Argued in** — no study — decided in review. Drawn in `prototype/permapress-imprint-empty-banners-portfolio.html`
  (the six styles, everything set aside, the three kinds side by side, and the picker on manage).
- **Supersedes** — —
- **Extends** — [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md),
  [0204](./0204-banner-styles-differ-by-kind.md), [0198](./0198-one-card-anatomy-for-every-kind.md),
  [0200](./0200-a-portfolio-is-named-sections.md)

## Context

0203 and 0204 gave publications and identities a band drawn from the seed when there is no
`coverImage`. Portfolios were not in either record. `PortfolioPage` draws the cover band only when
there is a cover; without one the head starts at the top of `main` with no band. That is the
failure 0203 refused for the other two kinds: the 64px mark has no edge to overlap, and text starts
about 120px higher than on a portfolio with a photograph (principle 02).

A portfolio is a third kind of head. Its owner is a person, and the page already says so:
`PortfolioPage` draws the mark through `Mark kind="identity"`, a circle in `identityColor` of the
portfolio's name. What it holds is pieces of work of mixed kinds (0198). 0204 split the styles by
kind as a second cue: constructed forms behind a publication's square, drawn and organic forms
behind a person's circle. Reusing the identity set would make a portfolio's head identical to its
owner's identity head. Reusing the publication set would contradict the circle.

## Decision

**When a portfolio's seed has no `coverImage`, its banner is Tint or one of six styles of handled
paper: cut, torn, pieced, combed, engraved, fanned. The band is always drawn, and the mark
overlaps it by half, as on the other two heads.**

| Value | Name | What it draws | Reference |
| --- | --- | --- | --- |
| `tint` | Tint | The colour at 14% on paper. **Default.** | — |
| `clippings` | Clippings | Cuttings pasted in no order, a few degrees off square, two edges cut and two torn; later pieces cover earlier ones; piece size follows noise. The pieces are blank. | Press-cuttings books; *papier collé* |
| `patchwork` | Patchwork | The band cut and cut again at up to 28° off square, finer where noise says. Each piece is one of three tints, hatched, or dotted. Seams are dashed, one per cut. | Crazy quilts; oblique binary space partition |
| `hatching` | Hatching | Tone by line: one family of parallels where noise is light, a second across it where darker, a third on the diagonal in the deepest shade. | Copperplate engraving |
| `pastepaper` | Paste paper | Fourteen to twenty-two comb sweeps through a tinted paste, mostly arcs turned about a pivot, some waves dragged across. Each leaves a darker band with light lines scraped through it; later sweeps cut through earlier ones. | Bookbinders' paste papers (17th–18th c.) |
| `cutouts` | Cut-outs | Lobed leaf forms cut with scissors and straight-cut offcuts, laid flat and opaque, each covering what is under it; sizes follow noise. | Matisse, *papiers découpés* (1943–54) |
| `folio` | Folio | Five to seven fans of leaves spread from bolts below the band, each leaf covering the one beneath. | Swatch books; *portare folium* |

Cut-outs is the one organic form in the set, as L-system plants is in the publication set. Flat,
opaque paper and the straight offcuts keep it apart from the identity set's Stone and Circle packing.

Measured in the prototype at desktop width, uncompressed, for its default uid: Cut-outs 9 KB,
Hatching 10 KB, Folio 11 KB, Patchwork 27 KB, Paste paper 47 KB, Clippings 51 KB. The heaviest band
across twelve uids was Paste paper at 71 KB and Clippings at 69 KB, the closest to 0204's 80 KB
budget. Every style draws in under 11 ms.

Rules, all from 0203 and 0204 unless marked:

- **One colour: the mark's.** `identityColor(name)`, the colour `PortfolioPage` already gives the
  mark, so band and mark match. Marks at an opacity on a ground of that colour at 7%; opaque pieces
  (Clippings, Cut-outs, Folio) are that colour mixed with paper. No second hue. Open question 36
  applies here as it does to identities: renaming the portfolio recolours its band.
- **Seeded from the portfolio's seed uid alone**, with the style's value, as 0204.
- **The 1200 × 160 frame, scaled to cover, anchored left; the calm lower edge; 80 KB per band.**
- **A value of the wrong kind or an unknown value draws `tint`.** A portfolio sealed with `swirl`
  draws Tint, not Swirl.
- **The band is always present (new).** With a photograph, the photograph; without, the sealed
  style. The 64px circle overlaps the band's lower edge by half (0037), so text starts in one place
  whether or not there is a photograph.

Set aside, and drawn on the prototype so the reasons can be seen:

- **Woodcut** (tapered gouge marks in slowly bending rows) **and Chine-collé** (large cuttings
  with Hatching printed across them). Kept for later. Woodcut is 76 KB at its heaviest, with little
  room under the budget; Chine-collé overlaps Clippings and Hatching if both ship.
- **Creased** (folds edge to edge, each shadowing one side) **and Strata** (layers folded and
  faulted). Dropped in review.

- **Contact sheet.** Empty frames are the shape of images that have not loaded (0203's failure) and
  suggest photographs the record doesn't hold (0198: the slot is never invented). It repeats.
- **Spines.** Reads as a bar chart; a reader counts the bars as pieces of work, a number the band
  doesn't know (principle 14). 0204 retired Fingerprint for the same shape.

## Alternatives

- **Reuse the identity set.** A portfolio and its owner's identity would draw the same band, and the
  second cue that 0204 added would be lost on the one page where both kinds sit side by side in a
  reader's history.
- **Reuse the publication set.** Contradicts the circle mark; a portfolio is a person's.
- **No band, as today.** Refused for the reasons 0203 gives for the other two kinds.
- **Tree rings, Moiré, Weave, Marbling**, all drawn on the prototype. Rings are read as a count of
  years (principle 14) and are Contour again; moiré changes with scroll, zoom and device pixel
  ratio, so two readers do not see one band; weave repeats every 32 units and takes nothing from the
  uid but the colour; marbling is the identity set's Swirl.
- **Ruled "text" inside Clippings.** Greeked lines read as a loading skeleton and as content we made
  up. The cuttings stay blank.

## Consequences

- `@permapress/imprint`: `BandKind` gains `'portfolio'`, `PORTFOLIO_BANNER_STYLES` lists `tint` and
  the six, and `bandStyles.ts` gains `PORTFOLIO_DRAW`. The prototype's draw functions write absolute
  coordinates; ported, they use the existing `poly` / `chain` writers. Paste paper and Clippings must
  be checked against the budget across a wider uid sweep, since they were the heaviest here. The band tests gain
  the portfolio kind (determinism, wrong-kind fallback, colour, weight). The theme version moves
  when it ships (0136).
- `PortfolioPage` always renders the band (`EmptyBand` with `kind: 'portfolio'` and
  `identityColor(name)` when there is no cover), and its mark moves up to overlap it by half. This
  moves where the head text starts on every portfolio without a cover, the page and Preview both.
- `bannerStyle` gains the portfolio values, and the schema gap
  [`bannerStyle` on Identity, Publication and Portfolio](../schema-gaps.md) now names Portfolio. Until it can be
  sealed, every empty portfolio banner draws `tint` and the picker in `PortfolioEditPage`'s banner
  slot is not shown.
- 0206's share images cover publication and identity pages only. If portfolio share images are
  added, they draw this band.
