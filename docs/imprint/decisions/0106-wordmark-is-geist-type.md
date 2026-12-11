# 0106 — The wordmark is Geist type, not a PNG

- **Status** — Accepted
- **Date** — 2026-09-15
- **Argued in** — no study — decided in review (app chrome vs drawn logotype mismatch)
- **Supersedes** — the file path and “drawn logotype” clauses of [0053](./0053-wordmark-is-type.md); the “public host chrome may keep the PNG” consequence of [0105](./0105-initializing-is-the-marketing-door.md)

## Context

[0053](./0053-wordmark-is-type.md) locked the wordmark to `packages/app/src/assets/img/wordmark.png` —
a geometric sans that is not Geist. App chrome, marketing chrome, and the initializing screen
([0105](./0105-initializing-is-the-marketing-door.md)) already set **PermaPress** in Geist
([0029](./0029-geist-over-inter.md)). Shipping both marks made the name change drawing and
apparent size between surfaces.

## Decision

**The wordmark is the word PermaPress set in Geist.** No PNG. No icon. No octagon.

Sizes (letter height / type size):

- **15px** in app chrome and public host mastheads
- **13px** in public host footers

Always ink on paper on reading and tool surfaces. On the marketing machine layer and the
initializing door, inverted ink ([0105](./0105-initializing-is-the-marketing-door.md)). Never
recoloured to `--seal`, `--press`, or a publication accent. Never used as a button.

## Alternatives

- **Keep the PNG for public host only.** Rejected: two marks for one name.
- **Redraw the PNG in Geist.** Rejected: live type already is Geist; a second asset will drift.

## Consequences

- Delete `wordmark.png` from `packages/app`, `apps/site/src/assets`, and `apps/site/public`.
- Public `Wordmark.astro` renders type. Prototype studies that still point at the file are stale
  specimens.
