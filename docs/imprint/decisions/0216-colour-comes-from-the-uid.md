# 0216 — Every record's colour comes from its seed uid, never its name. A picked colour is sealed as its family

- **Status** — Accepted; *Drafts* **superseded by
  [0217](./0217-a-draft-colour-is-a-family-sealed-at-first-publish.md)**; the reason given for `uid`
  ("Seed can't clear a property") **superseded by [0230](./0230-seed-can-clear-uid-stays.md)**, and `uid` stays
- **Date** — 2026-10-22
- **Argued in** — no study — decided in review. Closes open question 36.
- **Supersedes** — in [0215](./0215-a-publication-picks-a-colour-family.md), *What is sealed* (the
  resolved hex) and *Identities and portfolios — Not covered*. In
  [0212](./0212-portfolio-banner-styles.md), `identityColor(name)` as the portfolio's colour. In
  [0203](./0203-an-empty-banner-is-drawn-from-the-seed.md), the identity colour's input, left to
  question 36.
- **Extends** — [0087](./0087-accent-derived-from-seed-uid.md), [0215](./0215-a-publication-picks-a-colour-family.md),
  [0021](./README.md), [0002](./0002-locked-slot-true-fallback.md)

## Context

An identity's colour, and since 0212 a portfolio's, is `identityColor(name)`: a hue hashed from the
display name. Renaming one recolours its portrait, its band and every byline that carries its mark.
An author who fixes a typo in their name finds their colour changed, with nothing to say why.
Publications stopped hashing the name in 0087 for the same reason. Colours generated from a hash are
familiar from identicons, and readers expect them to stay put; a uid is fixed for the life of the
record, and a name is not. Open question 36 asked which input to hash.

Answering it also unblocks the picker. 0215 left identities and portfolios out because an override
on a colour that moves with the name would not hold.

Writing this up found a fault in 0215. A draft has no seed uid until its first Publish; until then
the app identifies it by its local id. 0215 seals the resolved hex and accepts it only if it is one
of the ten colours *the uid* can have. A family picked on a draft resolves against the local id, so
at the first Publish the sealed hex matches none of the uid's colours and the title falls back to
its default colour. No `accent` has been sealed yet (no schema has the field), so changing the
encoding now costs nothing.

## Decision

**Every record's colour is hashed from its seed uid. A name is never hashed for colour. The owner
may pick one of 0215's nine families instead, on publications, identities and portfolios alike, and
the pick is sealed as the family's name, not a hex.**

### The default colour

| Kind | Default |
| --- | --- |
| Publication | 0087, unchanged: one of the six `--pub-*`, indexed by the uid |
| Identity, portfolio | 0021's ground, `hsl(h 62% 40%)` with the reserved bands skipped, where `h` hashes the normalised seed uid (0087's normalisation) instead of the name |

`identityColor` takes the seed uid. The portrait's ground, the band, the mark on bylines, author
cards and a title's people stack, and the share image all draw from it, so they always agree.

### A surface with a name and no seed

A writer the feed names who is not an identity yet (0183) has no record to take a colour from. Their
initials draw on `--ink-2`. The name is never hashed to make one up.

### Drafts

Before its first Publish a record has only a local id. Its default colour is drawn from the local id
and is provisional: it changes once, at the first Publish, when the uid exists. A picked family does
not change; only its shade moves inside the family, which is the uid's to set. The Colour row on a
draft ends with *Your colour is set by the uid at your first Publish. A family you pick now stays.*
Preview's draft note (0188) says the same.

### What is sealed

`accent`, on Publication, Identity and Portfolio: optional text holding a family's value from 0215's
table (`crimson` … `stone`), or `uid` for the record's own colour. Absent, `uid`, or any other value
draws the default. The renderer works out the shade from the family and the uid, as 0215 describes.
`uid` exists because Seed can't clear a property
("Change request: a way to clear a property, starting with Image"): once a family has been published,
going back to the default seals `uid`.

How a family is drawn is Imprint's, like a banner style (0204): the value is the record, the
drawing is typesetting. A Seed client without the palette draws the default. Families are never
edited once shipped; a retired family keeps drawing its old range.

### The picker

0215's Colour row is offered on identity and portfolio manage too, first in the Style popover, with
the same nine families. The first swatch is **This identity's colour** or **This portfolio's colour**.
The families were audited against white initials, which is what the identity and portfolio marks
carry. With a photograph the band chip is **Colour**, as on a publication.

## Alternatives

- **Keep hashing the name.** A rename recolours the record with no warning; refused in review.
- **Hash the name until there is a uid, then switch.** Every draft identity would change colour at
  first Publish *and* on every rename before it, for no gain over the local id.
- **Freeze the draft's colour at first Publish by sealing it.** The draft's colour comes from a local
  id, which another device disagrees with (0087). Sealing it would make a device's accident permanent.
- **Seal the hex, as 0215 did, and re-resolve it at Publish.** Works, but needs a publish-time step
  that rewrites the field, and any client that seals a hex from a draft reintroduces the fault. A
  family name means the same thing before and after the uid exists.
- **A separate palette for identities.** Possible later. The nine families already pass the contrast
  floor for white initials, and one set keeps the picker the same on every kind.

## Consequences

- **Every existing identity and portfolio changes colour once**, when this ships: the cost question
  36 named. The drawing changed, so the theme version in the render key moves (0136) and cached pages
  and share images are rebuilt.
- `@permapress/imprint`: `identityColor(seedUid)`; `PUBLICATION_ACCENT_FAMILIES` (0215) becomes
  `ACCENT_FAMILIES`, used by every kind; one `resolveAccent(kind, seedUid, accent)` replaces
  `resolvePublicationAccent` and the bare `identityColor` calls. Tests: determinism per uid, a draft id
  and a uid giving different defaults, the same family name giving a shade inside its range for both,
  and unknown values drawing the default.
- `Mark kind="identity"` takes a `seedUid` and stops hashing `name`. Callers that already have the
  seed pass it: `AuthorCard`, `PostArticle`'s byline, `PublicationHeader`'s people, `IdentityHeader`,
  `PortfolioPage`, `apps/site`'s identities index and network gateway, and the share image card.
- The app's `IdentityAvatar` draws a DiceBear identicon when there is no portrait; the public page
  draws initials. It moves to the reader's `Mark` (0002), so the app and the host draw one avatar.
- `PortfolioListItem` uses the publication accent for a portfolio (0215's consequences); it moves to
  `resolveAccent('portfolio', …)`.
- Schema v5 gains `accent` on Identity and Portfolio as well as Publication, with the family
  encoding above in place of 0215's hex.
- Open question 36 closes.
