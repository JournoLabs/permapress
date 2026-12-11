# 0203 — An empty banner is drawn from the seed: Tint by default, one of five styles by choice

- **Status** — Accepted; the identity colour's input, left to open question 36, **decided by
  [0216](./0216-colour-comes-from-the-uid.md)** (the seed uid)
- **Date** — 2026-10-16
- **Argued in** — no study — decided in review. Drawn in
  `prototype/permapress-imprint-empty-banners.html`.
- **Supersedes** — [0036](./README.md). The banner sentences of principles 02 and 18, the banner
  clause of [0002](./0002-locked-slot-true-fallback.md)'s Consequences, *Never generate the banner* in
  [0062](./0062-identity-page-is-a-live-index.md), *Never generate the banner, never flood it with the
  accent* in [0056](./README.md), and *draws the wash band* in
  [0186](./0186-a-banner-comes-from-the-seed.md).

## Context

0036 made an empty banner `--wash` (`#f7f9f9`) plus one hairline, on the argument of principle 18: a
banner is the largest thing on the page, and a generated one is the only thing on the page that isn't
true. 0002 extended the same reasoning: at 40px the slot has a true fallback (the mark or two
initials), at banner size it has none, so it gets a wash.

Shipped, the wash is near-white on white paper with a hairline under it. Readers have learned that
shape from skeleton loaders: a light-grey rectangle is an image that has not arrived. On the public
publication and identity heads it reads as a broken page. Removing the band was tried in review and
refused: the head floated, the 56px mark and 96px portrait had no edge to overlap
([0037](./README.md)), and text started about 120px higher than on a head with a photograph, which
breaks principle 02's rule that media may not move where the text starts.

0036's real target was a picture the product makes up and presents as if it were the author's: an
identicon or gradient from a wallet address, a stock illustration. A band built only from things the
page already prints (the title's accent, its mark, its seed uid) does not make anything up. The
record is the same; the band shows it.

## Decision

**When the seed has no `coverImage`, the banner is drawn from the seed in the owner's accent. The
default is Tint. The owner may seal one of five styles.**

The colour is the owner's existing accent and nothing else:

- **Publication** — `resolvePublicationAccent(seedUid, data.accent)`, one of the six `--pub-*`
  ([0087](./0087-accent-derived-from-seed-uid.md)).
- **Identity** — the same colour as the initial portrait's ground (`identityColor`), so the band and
  the portrait always match. Which input that colour hashes is open question 36.

Both already skip the seal band (190–225) and the press band (275–310). No style adds a second hue.

The five styles. Any variation inside a style comes from the seed uid, never from a name, slug, wallet
address or local id, so one record always draws one band:

| Value | Name | What it draws |
| --- | --- | --- |
| `tint` | Tint | The accent at 14% on `--paper`. Flat. **Default.** |
| `solid` | Solid | The accent at 100%. |
| `ruled` | Ruled | The accent at 8% on paper, with horizontal 1px rules in the accent. Rule spacing (7–11px) and the interval of a heavier 2px rule come from the uid. |
| `endpaper` | Endpaper | The accent at 10% on paper, with the mark's initial repeated on an offset grid at 20%. Grid step and angle come from the uid. A logo is not tiled; the initial is. |
| `fingerprint` | Fingerprint | The accent at 9% on paper, with one bar per hex digit of the normalised seed uid (0087's normalisation), bar height and opacity set by the digit. The eight-hex trunc from the URL ([0083](./0083-slug-and-uid-trunc.md)) is printed in `--ink-2` mono, top right. |

Rules every style keeps:

- **The band keeps its geometry.** Fixed height (160 / 120 / 100, [0072](./0072-banner-keeps-source-and-focal-point.md)),
  the mark or portrait overlapping the lower edge by half (0037). No hairline: the band is a colour,
  not a frame.
- **Patterns are drawn at a fixed pixel scale and cropped by the band**, anchored left so the area
  behind the mark is the same at every width. They are never stretched.
- **A photograph replaces the style.** Removing the photograph brings the sealed style back.
- **The style is sealed** with the identity or publication, as `bannerStyle` next to `coverImage`
  ([`schema-gaps.md`](../schema-gaps.md)). Absent or unknown is `tint`. Two renderers of one sealed
  head draw one band, the same reasoning as 0072's focal point.
- **A surface that has no seed head** (an identity known only from the feed, 0186) draws `tint` from
  the uid it has. It never guesses a sealed style.
- **Never generated from a wallet address**, which is the part of 0036 that stands.

On manage, the empty banner slot is where the style is chosen, in the live slot like 0072's
adjuster: the upload control and five thumbnails, each drawn with the owner's accent and uid. Picking
one changes the slot and, like any field, is public at the next Publish.

## Alternatives

- **Keep the wash (0036).** Refused: it reads as a load failure, which is a worse untruth than a
  colour the record already owns.
- **Tint only, no choice.** Considered. It fixes the failure on its own, and it is the default. The
  styles are there because the band is the largest thing on the owner's page, and principle 41 says
  the product does not choose what it shows when the owner can.
- **No flood (0056).** 0056 refused filling the band with the accent. That holds for the default:
  Tint is 14%. Solid is the one style that floods, and only an owner who picks it gets it.
- **A darker grey, as X does.** Refused for the same reason, and grey says nothing about whose page
  this is.
- **No band; the head is type, as on Substack and Ghost.** Refused in review: the overlapping mark
  loses its edge, the head floats, and text moves ~120px between a page with a photograph and one
  without (principle 02).
- **An identicon or gradient from the wallet address.** Still refused. It reads as crypto, it is the
  same for every title the wallet attests, and it shows a key, not the record.
- **Free colour or free pattern choice.** Refused: kicks outside the audited palette and the reserved
  bands ([0011](./0011-reserve-hue-band.md)). Five styles in one accent are the ceiling; a photograph
  is the escape hatch, as a logo is for the accent.
- **Sample a colour from the portrait or logo** (Spotify, Discord). Not taken: most heads that lack a
  banner also lack a portrait, and a sampled colour can land in a reserved band.

## Consequences

- Principle 02 keeps its rule and loses its banner exception. Principle 18 is rewritten to say what a
  banner may be generated from.
- `packages/reader` (`PublicationHeader`, `IdentityHeader`) and the app's `IdentityHeader` replace
  `--wash` plus hairline with one shared band renderer that takes `(kind, seedUid, accent, initial,
  bannerStyle)`. It belongs in `@permapress/imprint` next to `accent.ts`, because the host and the
  app must draw the same band. The theme version in the render key (0136) moves when it ships.
- Publication and identity manage gain the style control. Until `bannerStyle` can be sealed, every
  empty banner draws `tint` and the control is not shown: it would offer an action the product cannot
  perform.
- Open question 36 asks whether the identity ground hashes the seed uid instead of the name. Until it
  is answered, renaming an identity recolours its band along with its portrait.
- A premium theme that changes banner height ([0057](./0057-premium-restyles-this-page.md)) reuses
  the sealed style and crops it like any other band.
