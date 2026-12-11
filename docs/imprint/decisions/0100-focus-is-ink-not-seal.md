# 0100 — Focus is ink, not seal

- **Status** — Accepted
- **Date** — 2026-09-07
- **Argued in** — no study — decided in review (daily use of forms; follows [0099](./0099-field-hairline-is-field.md))
- **Supersedes** — the focus-ring exception in [0008](./0008-seal-blue-0f6fde.md) and principle 08;
  the “focus ring is the one permitted blue” clause of [0074](./0074-editable-hairline-not-well.md)
  and [0080](./0080-bring-in-is-one-flow.md); the “Blue is the seal and the focus ring” sentences in
  [0088](./0088-authoring-app-is-a-tool.md) and [0086](./0086-marketing-is-the-same-team.md)

## Context

[0008](./0008-seal-blue-0f6fde.md) let the focus ring use `--seal` because it “means the same thing
in a different tense.” Study 14 then stacked that ring on the field hairline: a 2px seal box at a
3px offset, plus a line that darkened to `--ink`.

After use the box reads as a browser-error outline, not as the seal. A focused draft is not a
record. The metaphor gave blue a second job, which is the failure principle 08 exists to prevent.

Popular form systems use one focus language, not two. shadcn v4 and Tailwind / Catalyst hug a well
with a quiet ring (default `--ring` is mid gray, not primary). Material 3 thickens the field
indicator and explicitly does not use the generic offset focus box on text fields. Linear darkens
the line. The GOV.UK-style offset rectangle is the other family — a11y-loud, not editorial — and
is the one we accidentally joined.

## Decision

**Blue means there is a record of this and you can check it yourself. Nothing else may be blue.**
The focus-ring exception is withdrawn.

- An addressed field shows focus by thickening the hairline to 2px `--ink`. No outline. Padding
  compensates so the extra pixel does not shift the layout. Invalid keeps 2px `--danger` and leaves
  the line; focus and error are different facts.
- Keyboard focus on chrome — pills, icon buttons, tabs, sheet closers — is a 2px `--ink` outline
  at a 2px offset. Not `--seal`. Not `--press`.
- shadcn `--ring` and `--sidebar-ring` alias `--ink`. They are no longer `--seal`.

`--press` remains the page verb. It does not mark a caret.

## Alternatives

- **Keep the seal box on fields for accessibility.** Rejected: a 2px `--ink` underline is 18.51:1
  on paper and has more than enough area for WCAG 1.4.11. Material 3 already dropped the generic
  focus box on text fields for the same reason. Two focus languages is what failed the smell test.
- **Keep the exception for chrome only.** Rejected: two blues is still two meanings. An ink outline
  on a pill is the conventional keyboard ring and does not dilute the seal.
- **Paint the underline `--seal` or `--press`.** Rejected: that is Material’s colored indicator, and
  it is exactly the reserved-hue collision [0008](./0008-seal-blue-0f6fde.md) and
  [0090](./0090-press-is-fuchsia.md) exist to prevent. A focused draft is neither a record nor a verb.

## Consequences

- Principle 08 loses its exception. Principle 43 names the thickened ink line.
- `--ring: var(--seal)` in the authoring app is wrong. So is `focus-visible:outline-seal`.
- The hex in [0008](./0008-seal-blue-0f6fde.md) stands. Only the exception moves.
- Study HTML that still draws a seal focus ring is stale. Do not rewrite it.
