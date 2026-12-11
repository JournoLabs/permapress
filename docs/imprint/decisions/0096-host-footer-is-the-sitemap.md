# 0096 — The host footer is a sitemap. The dateline is words.

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (public post chrome after 0094)
- **Supersedes** — the “footer stays in the well” sentence of [0095](./0095-public-masthead.md); the “seal plus *Published*” control in [0094](./0094-record-is-asked-for.md); the `showWordmark` split on the public footer

## Context

After [0094](./0094-record-is-asked-for.md) the article ends and the host footer is the only thing
under it. Shipped, that footer was a 720px caption: wordmark, compositor line, a top rule that
resolved as ink when `border-rule` failed to paint `--rule`. It read as a black bar, then a
whisper. A reader who finished a post had no door to the rest of the host.

The byline stacked two seals on consecutive lines — one on the name, one on *Published*. The
second is the same mark meaning the same thing, and the dateline is already the control that
opens the record.

About, Pricing, and Careers are not written. A footer that links to them anyway would offer
actions the product cannot perform (principle 15). A footer that omits the company column until
those pages exist would have to be redesigned the day they do.

## Decision

**The footer is viewport chrome, like the masthead.** Same insets (20px, 32px from `sm`). One
hairline on `--rule` (`border-[color:var(--rule)]`, the token the masthead already uses). No
wash, no fuchsia, no well.

**It is a three-column sitemap.** Host (wordmark + compositor credit), Product (the directories
and *Open PermaPress*), Company (About, Pricing, Careers). Links are ink-2, hover ink. Never
blue, never `--press`.

**Company destinations are host pages even when thin.** They state a fact
([0079](./0079-empty-posts-list.md)’s empty-list honesty, principle 13). They do not 404, and they
do not pretend a price or a role exists. When those pages gain real copy, the footer does not
change.

**The dateline is the words *Published {date}*.** The seal stays against the name
([0005](./README.md), [0006](./0006-seal-not-check.md)). It does not repeat on the line below.
The words remain the control that opens the record panel.

The record panel matches the authoring sheet’s motion: in from the right, 500ms, 700ms from
`sm`, ease-in-out. Overlay is ink at 40%. No shadow. Paper, one hairline.

## Alternatives

- **Keep the well footer; only fix the rule colour.** Rejected: a caption is not a host. The
  masthead already left the well ([0095](./0095-public-masthead.md)).
- **Link Company items that 404.** Rejected: principle 15.
- **Grey the unbuilt Company links.** Rejected: a label whose only content is a problem
  (principle 13).
- **Use the marketing homepage footer** (`Footer.astro`: fuchsia wash, grey-200, hover fuchsia).
  Rejected: that surface is the billboard ([0086](./0086-marketing-is-the-same-team.md)). Public
  pages stay Imprint tokens.
- **Seal on both byline rows.** Rejected: one mark, against the name.

## Consequences

- `about`, `pricing`, and `careers` join the reserved first-path set ([0083](./0083-slug-and-uid-trunc.md)).
- Directory and publication-index footers carry the wordmark. Repeating it under a wordmark
  masthead is the same lockup a marketing footer already uses.
- [0053](./0053-wordmark-is-type.md)’s 13px footer size stands.
- [0046](./0046-typesetting-not-in-the-record.md) still lives in the host column.
