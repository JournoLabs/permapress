# 0102 — The host gateway is a map of the three directories

- **Status** — Accepted
- **Date** — 2026-09-12
- **Argued in** — no study — decided in review (reading-tier wayfinding)
- **Supersedes** — —
- **Extends** — [0061](./0061-public-publication-list.md), [0066](./0066-public-identity-list.md),
  [0069](./0069-public-post-list.md), [0095](./0095-public-masthead.md),
  [0096](./0096-host-footer-is-the-sitemap.md); the three-specimen pattern of
  [0071](./0071-more-from-is-three-cards.md)

## Context

The three host directories (`/publications`, `/posts`, `/identities`) exist, and the host footer
is a sitemap ([0096](./0096-host-footer-is-the-sitemap.md)). A reader who finishes an article can
reach them. A reader already on a directory cannot move sideways without the footer, and the
wordmark on reading-tier pages still went to marketing (`/`). Marketing is the billboard
([0086](./0086-marketing-is-the-same-team.md)); it is not a map of what is on the host.

A persistent nav of the three directories on every public page — including articles — would reopen
[0041](./README.md) and put product chrome on someone’s journalism. That remains refused.

## Decision

**The host’s reading root is `/network`.** It is a map of the three catalogues, not a fourth
directory and not a mixed feed. `/read` is a same-page alias while the path is felt out. Chrome
(wordmark, footer) prefers `/network`. Neither path 301s to the other yet.

**Three specimen bands.** Publications, Posts, Identities — three items each, newest first under
the same omit rules as the full directories (empty titles and bylines out). The band heading is
the link to the full list. Circles and squares stay in their own bands; the three types do not
interleave ([0069](./0069-public-post-list.md), principle 40).

**Copy names the model in running prose, not a diagram.** A publication is a title and holds
posts. A post is a sealed document and belongs to one title. An identity is a person, signs
posts, and may write for more than one title.

**Reading-tier wordmark goes to `/network`.** That includes the three directories, the gateway,
publication and identity indexes, unaffiliated post pages, and the host footer wordmark. Company
pages (About, Pricing, Careers, legal) keep the wordmark on `/`. Article mastheads stay
publication-owned ([0095](./0095-public-masthead.md)); they do not gain directory links.

**The three directories get quiet sibling text links** (Posts · Publications · Identities). Ink-2;
the current name is ink and not a link. Not a selected tab strip (principle 07). Sibling links
belong only on the three host directories, not on a title’s or a person’s own index.

**No search or filter field until the product can perform it** (principle 15). Bands are shaped
so a field can sit under each heading when query helpers land.

`network` and `read` join the reserved first-path set ([0083](./0083-slug-and-uid-trunc.md)).

## Alternatives

- **Put the three links in every host masthead, including articles.** Rejected: article chrome
  belongs to the title ([0041](./README.md), [0095](./0095-public-masthead.md)).
- **Replace `/` with the gateway.** Rejected: marketing is a different surface
  ([0086](./0086-marketing-is-the-same-team.md)); [0061](./0061-public-publication-list.md) kept
  `/` as the front door.
- **A mixed “what’s new” river.** Rejected: principle 40; the directories do not mix.
- **Pick `/read` only.** Deferred: both routes ship; chrome prefers `/network` while the name is
  felt out.

## Consequences

- Principle 40 gains: a host gateway may name the three doors and show a specimen of each; it may
  not interleave them.
- Footer Product column lists Network, then the three directories, then Open PermaPress.
- Search still lands on all three directories together when it lands; the gateway is the natural
  place for a host-wide lookup later, not the article bar.
