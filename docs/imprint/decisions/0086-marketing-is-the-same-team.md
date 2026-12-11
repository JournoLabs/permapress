# 0086 — The marketing host is the same team, not the same surface

- **Status** — Superseded by [0311](./0311-marketing-has-its-own-design.md)
- **Date** — 2026-09-04
- **Argued in** — no study — decided in review (homepage / marketing pass)
- **Supersedes** — —

## Context

Imprint was specified for lists, forms, and published pages. Applying those rules unchanged to
`apps/site` produced a specification: paper, 40px titles, no photograph, no atmosphere. Ghost’s
marketing site and Ghost’s admin are obviously the same team and are not the same surface. EAS
puts a painterly field behind an attestation card. A marketing page that only obeys the reading
rules has no pulse.

The published article is still paper. The host’s front door is allowed to be a billboard, as long
as it is recognisably ours.

## Decision

**Marketing shares the team’s marks, not the app’s layout.**

It uses the wordmark ([0053](./0053-wordmark-is-type.md)), Geist ([0029](./0029-geist-over-inter.md)),
ink pills, paper as the default ground, and the seal only to mean “you can check this”
([0008](./0008-seal-blue-0f6fde.md), [0006](./0006-seal-not-check.md)). Hues 190–225 stay reserved.
Prose links stay ink. There is still no publish green, no warning yellow, no link colour.

It may do things a published page may not:

- Display type larger than the reading scale (40 / 25 / 19).
- Photography and still life — including stock that is craft, not a fake endorsement.
- A pull quote on paper, study-10 blockquote geometry, no dark island.
- A fuller masthead than the single session-aware control on a public post.

It may not invent a seventh brand hue, recolour the wordmark, or use blue for anything but the
seal and the focus ring.

The positioning is independence ([0085](./0085-publish-unpublish.md)), not irrevocability. The
page sells a writing tool that outlives its maker. It does not threaten the writer with a medium
that refuses them.

## Alternatives

- **Marketing is an Imprint screen.** Tried on the first homepage pass. Lost: legally correct,
  soulless. The published page is the surface that has to stay paper.
- **A separate brand for the marketing site** (new type, new colour, new wordmark). Rejected: the
  visitor who clicks through should arrive in the same room. Ghost, not a second company.

## Consequences

- [0063](./0063-wordmark-owns-host-pages.md) still holds: the wordmark owns the marketing masthead.
  The bar may carry more than one control.
- Principle 06 (never tint a reading surface) applies to pages that hold someone’s journalism, not
  to the host’s front door. Wash and photography on marketing are a mood, not a colophon exception.
- The coffee still-life and the letterpress plate already in `apps/site` are legal marketing media.
  A generated blur in the reserved hue band is not.
