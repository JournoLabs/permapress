# 0181 — A highlight is a grey band under the line, not a hue

- **Status** — Accepted
- **Date** — 2026-10-09
- **Argued in** — no study — decided in review (left open by [0180](./0180-editor-body-is-imprint-prose.md))
- **Supersedes** — —
- **Extends** — [0180](./0180-editor-body-is-imprint-prose.md), [0175](./0175-render-sanitizes-last-against-one-allowlist.md)

## Context

0180 kept Highlight in the editor because `<mark>` survives 0175's allowlist and is real
semantics: an author marking a passage. But `.imprint-prose` never set it, so the public page drew
the browser's default, which is yellow. Principle 12 has no warning yellow, and no hue is free to
take the job:

- Blue is the seal (principle 08).
- `--press` is the authoring app's product colour, and is not legal on a page that holds someone's
  journalism (0088, principle 05).
- Publication accents identify a title and collide across a network ([0087](./0087-accent-derived-from-seed-uid.md), 0088).
- Red means no copy exists anywhere else (principle 10).

`multicolor` highlights carry their colour in `style`, which 0175 strips, so the archive already
holds only a bare `<mark>`.

## Decision

**`.imprint-prose mark` is ink text on a `--field` band under the lower 45% of the line.**

```css
color: inherit;
background: linear-gradient(transparent 55%, var(--field) 55%);
box-decoration-break: clone;
```

It is the same in the editor and on the public page, because both are `imprint-prose` (0180). It
is not a link, not a state and not a record, so it uses no colour that means one of those.

## Alternatives

- **A full `--rule` or `--wash` fill.** Rejected: nearly invisible on paper.
- **Bold, or no styling.** Rejected: it drops the author's mark, and bold already means something
  else in the body.
- **An Imprint hue.** Rejected: every hue in the system has a job, and none of them is emphasis.
- **Strip `<mark>` at sanitize.** Rejected: it is the author's intent, and it is in the archive.

## Consequences

- One rule in `packages/imprint/styles/tokens.css`. Archives already holding `<mark>` change
  appearance on the next render, not in their bytes.
- Highlight's `multicolor` option stays harmless but pointless. Turning it off is a follow-up, not
  a requirement.
