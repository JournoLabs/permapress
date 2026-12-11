# 0307 — A portfolio shares a card of its head, drawn like the other two

- **Status** — Accepted
- **Date** — 2026-11-25
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0206](./0206-share-images-render-on-request.md),
  [0212](./0212-portfolio-banner-styles.md), [0281](./0281-a-handle-is-a-short-address-the-account-holds.md)

## Context

0206 gave publication and identity pages a share card rendered by `apps/site` on request. Portfolio
pages were not in it, so a shared portfolio, `/@{handle}` included, shows the host's `og.png`, which
says nothing about whose work it is. Since 0212 a portfolio head has the same parts as the other two:
a cover or a band drawn from the seed, a mark overlapping it, a name and a description.

## Decision

**A portfolio page's `og:image` is its share card, rendered by the 0206 endpoint under a third
kind:**

```
/og/{theme version}/portfolios/{slug}-{trunc}/{head version uid}.png
```

Resolution, the 302 to the current head, the 404 for a revoked or unknown seed, and caching are
0206's. The card is 0206's card with:

- **Banner** — the portfolio's `coverImage` at its sealed focal point, else the band at its sealed
  `bannerStyle` from the portfolio set (0212), in the portfolio's accent.
- **Mark** — round, at 160px with the paper ring, as the page draws it (`Mark kind="identity"`):
  the portfolio's `logo`, else the accent and the name's initials.
- **Name and description** — the portfolio's `name` and `description`.
- **Address** — the host and the canonical slug-trunc path, even on `/@{handle}`. Principle 89: a
  handle is never printed in the public head. It is also not in the image's URL, so a card that
  printed it would keep an old handle until the portfolio is next published.

**No clips on the card.** The clips are a live index: they change without the portfolio's version
(principle 32), so a card keyed by the head version would show clips that are no longer there.

## Alternatives

- **A strip of featured clip images.** Refused for the reason above. Doing it right would need the
  clips' versions in the key, which 0206's URL has no place for.
- **Print `/@{handle}` as the address.** Refused: principle 89 keeps handles out of the public head,
  and the handle is held by the account, not sealed in the portfolio, so it is not in the render key.
- **Share the raw cover photograph.** Refused in 0206 for the other two kinds; the same reasons hold.

## Consequences

- `ShareImageKind` gains `portfolios`; the endpoint accepts it and resolves with
  `resolveSlugTrunc('portfolio', …)`.
- `card.tsx` gains `portfolioCardHead`, and its mark shape follows the kind: square for a
  publication, round for an identity or a portfolio.
- `loadPortfolioPage` returns `social` from `socialMetaForPortfolio`, so the portfolio route and
  `/@{handle}` share one card.
