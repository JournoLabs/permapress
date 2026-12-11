# 0074 — Editable values are hairlines, not wells

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 14 §05, §14
- **Supersedes** — —

## Context

Shipped form controls sit in rounded gray wells with cloud "Saved" chrome. That draws a second
surface on paper and implies a Save action the product does not have (local-first already patches).

## Decision

A control that writes the record uses the type of the record. An editable value is a hairline on
`--line`, never a well. The focus ring is the one permitted blue (`--ring` / `--seal`). There is
no Save control and no cloud-saved glyph on record fields. Invalid state is a sentence plus a
danger line — never an icon alone, never yellow.

## Alternatives

Restyled shadcn wells — refused; a well remains a second surface. Notion-like bare type with no
line — kept only for display headings, not for addressed fields that need a control boundary.

## Consequences

- `FormField` and siblings drop cloud icons and fuchsia/gray well chrome.
- Publish remains the only commit ([0076](./0076-publish-is-the-only-commit.md)).
