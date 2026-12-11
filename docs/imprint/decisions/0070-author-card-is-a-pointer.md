# 0070 — The author card is a pointer to the identity page

- **Status** — Accepted; the card’s place after the article is **superseded by [0094](./0094-record-is-asked-for.md)**
- **Date** — 2026-09-02
- **Argued in** — study 13 §04
- **Supersedes** — the Follow-by-RSS pill, the derived post count, and the ENS line on
  study 10's author card. The card's *position* (after the colophon) stands.

## Context

Study 10 put a person after the last sentence because Ghost and Substack both do, and
because a byline is too small to hold a bio. The card as drawn carried a Follow-by-RSS
pill, a count of posts on the title, and an ENS handle — three things invented because
there was no identity page to point at.

The identity page now exists ([0062](./0062-identity-page-is-a-live-index.md)). Follow is
an attestation in that page's head slot ([0064](./0064-follow-is-an-attestation.md)). The
sealed-post count lives in that page's facts. A handle does not exist
([0065](./0065-identity-url-is-the-uid.md)).

## Decision

**The author card is a pointer to the identity page. It holds a portrait, a name, a seal
and a bio. It does not Follow, it does not count, and it does not subscribe.**

The name is the link. Two authors stack, in byline order. A combined card would invent a
publication that is not this one.

RSS remains on the post page once: the masthead glyph, the publication feed, when that
feed exists. Study 10 §08 listed three placements; study 11 cut the publication-head pill;
this cuts the author-card pill.

## Alternatives

- **Keep study 10's card.** Rejected: Follow-by-RSS wears Follow's verb for a publication
  feed the masthead already offers, and the count and handle now have a home.
- **No card.** Rejected: the byline is still too small for a bio, and a reader who has
  just finished an investigation may want the sentence before they open the person.
- **Follow attestation on the card.** Rejected: [0064](./0064-follow-is-an-attestation.md)
  put Follow in the identity head. A second Follow on every article is a growth surface.

## Consequences

- Study 10's specimen is stale on the card and on the 9px-square wordmark (already stale
  per [0053](./0053-wordmark-is-type.md)).
- Principle 38 is unchanged; this is where it reaches the article.
