# 0057 — Premium may restyle the publication page, not the record

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 11 §09
- **Supersedes** — —

## Context

Premium subscribers get editing tools that alter the layout of their publication page and provide
custom styling. Without a boundary, the first custom homepage will ship an email form and a view
count. The tools themselves are not designed here; this is the contract they will be held to.

## Decision

**Premium may restyle this page. It may not restyle the record, and it may not add an action the
product cannot perform.**

May: archive layout (list, or a tighter stack that still honours the locked-slot rule); header
treatment (banner height, description placement, mark size 40–96, mark remains a square, empty
banner remains wash or a photograph); custom CSS (any colour outside hues 190–225); self-hosted
type (Arweave or our store — never a CDN).

May not: restyle the post page; reintroduce any refusal in [0047](./README.md) (email, counts,
paywalls, claps, comments, share buttons, cross-publication related); recolour the seal; enter the
reserved hue band; remove the wordmark or the renderer line from the footer.

The theme is stored by PermaPress, keyed by publication seed uid, applied only when
[0055](./0055-claim-fails-open.md) says premium. It is not written to the seed and not written to
Arweave. A lapsed subscription returns the page to Imprint without sealing a new version.

Name, description, logo and cover remain editable in the app for every publisher. Premium does not
unlock fields. It unlocks typesetting.

## Alternatives

- **Ghost-style full HTML ownership.** Rejected for the default; declined even for premium where it
  would let a theme reintroduce refused actions or remove the renderer credit.
- **Substack's homepage menu as the premium surface.** Useful as a reference for *what writers ask
  for* (list vs grid, header treatment). Not the product: their menu is built around Subscribe.
- **Custom post pages in the same overlay.** Closed on purpose. Reopening it collides with the
  colophon, the reading scale, and the one-session-aware-element rule.

## Consequences

- The editing tools are a new study, written against this table.
- Theme overlay storage is a schema/product gap; see [`schema-gaps.md`](../schema-gaps.md).
- Principle 34.
