# 0311 — Marketing has its own design. Imprint does not bind it

- **Status** — Accepted
- **Date** — 2026-12-08
- **Argued in** — no study — decided in review (code review PP-0042: marketing links and focus ring
  were fuchsia against 0086 and 0100)
- **Supersedes** — [0086](./0086-marketing-is-the-same-team.md);
  [0103](./0103-record-colour-is-the-seal.md); the Marketing row and the “no seventh brand hue”
  consequence of [0088](./0088-authoring-app-is-a-tool.md); [0100](./0100-focus-is-ink-not-seal.md)
  and principles 08, 09 and 53 where they reach marketing pages

## Context

[0086](./0086-marketing-is-the-same-team.md) let the marketing host be a billboard, but kept a list
of Imprint rules on it: prose links in ink, no link colour, no unrecorded hue, blue only for the
seal. [0103](./0103-record-colour-is-the-seal.md) then fixed one entry of the homepage’s colour key.
The homepage that shipped colours its links and its focus ring `--brand-ink` (`#A600B8`), inside the
press band, so the code review found it in breach of 0086 and 0100.

The rules were written for surfaces that hold someone’s work or help them make it, where one colour
has to keep one meaning across hundreds of screens. A marketing page is a different job: it has a
few seconds to make a visitor want to try the product, and it needs room to try things. Holding it
to the product’s rules turns each experiment into a decision record and each miss into a finding.

## Decision

**Marketing pages are designed on their own terms. Imprint’s principles and decisions do not bind
them.**

A marketing page is one whose job is to describe or sell PermaPress: today the homepage (`/`,
`MarketingLayout.astro` and `marketing.css`). The about, pricing, careers and network pages may move
to it when someone chooses to.

Marketing may pick its own colours, links, focus treatment, type, grounds, motion and layout, change
them without a record, and run experiments that the product would refuse. Aim for a visitor who
clicks through to feel they arrived at the same company, but that is a goal, not a rule. Nothing in
`docs/imprint/` is a reason to block a marketing change.

Imprint still binds everything else:

- the authoring app (`packages/app`, `apps/web`, `apps/desktop`), including the initializing screen
  ([0105](./0105-initializing-is-the-marketing-door.md), [0107](./0107-initializing-is-paper.md));
- every page that shows someone’s records: posts, publications, identities, portfolios, the
  directories, `/@{handle}`, and their 404s;
- shared components from `@permapress/imprint` and `@permapress/reader` when marketing embeds them.
  A real record panel on the homepage renders as the product renders it.

Accessibility is not an Imprint rule and still applies: text contrast meets WCAG AA and every
focusable element shows a visible focus indicator.

Product copy rules that describe what the product does stay true on marketing because they are
facts, not styling: the verbs are **Publish** and **Unpublish**
([0085](./0085-publish-unpublish.md)), and marketing does not claim a number or an action the
product cannot deliver.

## Alternatives

- **Keep 0086 and fix the CSS** (ink links with an underline, an `--ink` focus ring). Rejected: it
  clears this finding, but the next marketing experiment meets the same wall.
- **Supersede only 0086’s link and focus clauses.** Rejected: each later experiment (a new accent, a
  blue illustration, a different ground) would need its own record. The constraint is the problem,
  not the two clauses.
- **A separate brand for marketing**, which 0086 rejected. Not chosen here either: marketing may
  drift from the product’s look, but nothing requires it to, and the wordmark and Geist are already
  in `marketing.css`.

## Consequences

- PP-0042 closes with no CSS change. `marketing.css` keeps `--brand-ink` links and its fuchsia
  focus ring.
- 0103’s seal-blue record entry in the homepage colour key stays as the current design. It is now
  marketing’s choice, not a constraint.
- Agents and reviews do not report Imprint findings against `marketing.css`,
  `MarketingLayout.astro` or the components only the homepage uses. A finding there has to be a
  bug, an accessibility failure or a claim the product cannot back.
- "PermaPress — marketing homepage brief" describes where the current
  marketing design starts, not a contract a designer must keep.
- The cost: blue no longer means only “a record” everywhere a visitor looks. A visitor can meet
  blue that isn’t the seal on the homepage before meeting the seal in the product. The product keeps
  the rule; marketing decides whether to honour it.
