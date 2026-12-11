# 0099 — Field hairline is `--field`, not `--line`

- **Status** — Accepted
- **Date** — 2026-09-07
- **Argued in** — no study — decided in review (daily use of identity, publication, and import forms)
- **Supersedes** — the “the line is `--line`” clause of [0074](./0074-editable-hairline-not-well.md); the “Hairline on `--line`” clause of [0080](./0080-bring-in-is-one-flow.md)
- **Extends** — [0016](./0016-line-7f8d9a.md) (`--line` stays the closed-control edge)

## Context

[0074](./0074-editable-hairline-not-well.md) kept a hairline and refused a well. That still holds:
the page is paper, and a gray tray is a second surface.

It then painted that hairline with `--line` (`#7F8D9A`, 3.40:1), the token [0016](./0016-line-7f8d9a.md)
specified for outlined pills — a short perimeter that needs 3:1 so an unfilled button stays visible.
A 36rem field stroke at the same value reads as a rule under every value. After use, authors called
it black.

Study 14 refused `--rule` (`#EFF3F4`, 1.12:1) as the rest line because it disappears on a white desk.
The missing value sits between those two tokens. Tailwind gray-300 and shadcn `--input` both live
around 1.2–1.5:1. That is the cluster for a rest affordance, not for a closed control.

WCAG 1.4.11 asks 3:1 for the graphic that identifies a control or its state. Addressed fields already
have a visible label, so the rest hairline is affordance, not identification. Focus must still clear
3:1 — that is [0100](./0100-focus-is-ink-not-seal.md).

## Decision

```
--field: #C5CDD3   /* 1.61:1 on paper. Rest hairline of an addressed field. */
```

An editable value is a hairline on `--field`, never a well, never `--line` at rest.

| State | Stroke |
| --- | --- |
| Rest | 1px `--field` |
| Hover | 1px `--line` |
| Focus / expanded | 2px `--ink` ([0100](./0100-focus-is-ink-not-seal.md)) |
| Invalid | 2px `--danger`, plus the sentence |
| Disabled | 1px `--rule` |

`--line` remains the boundary of a closed control — outlined pills, quiet buttons, Connect.
[0016](./0016-line-7f8d9a.md) is not rewritten. shadcn `--input` stays aliased to `--line` so
outline buttons do not lighten.

No Save control and no cloud-saved glyph. Invalid is still a sentence plus a danger line — never
an icon alone, never yellow.

## Alternatives

- **Restyle to shadcn / Catalyst wells.** Rejected: [0074](./0074-editable-hairline-not-well.md)
  still stands. A well is a settings tray. Identity and publication manage are pages.
- **Use `--rule` as the rest line.** Rejected: 1.12:1 disappears. Study 14 was right about the
  floor, wrong that the only alternative is `--line`.
- **Keep `--line` on fields.** Rejected after use. The token is correct for a pill and too heavy
  for a measure-wide underline.
- **Reuse `--ink-3`.** Rejected: ink tokens only colour text ([0017](./README.md)).

## Consequences

- Principle 43 names `--field`. `.imprint-field` and the Page URL on bring-in pick the table up.
- Study 14 HTML that still draws `--line` at rest is stale. Do not rewrite it.
- A new surface token, not a revaluation of `--line`. Confusing the two is how this gets undone.
