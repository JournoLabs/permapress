# 0230 — Seed can clear a property. The sealed `uid` accent stays, for its own reasons

- **Status** — Accepted
- **Date** — 2026-10-27
- **Argued in** — no study — decided in review
- **Supersedes** — in [0216](./0216-colour-comes-from-the-uid.md), the reason given for `uid`
  ("`uid` exists because Seed can't clear a property")

## Context

0216 gives `accent` the value `uid` for the record's own colour, and says it exists because Seed
couldn't clear a property: once a family had been published, going back to the default had to seal
something. Seed 0.7.9 added `property.clear()`, Publish attests the EAS type's empty value for a
cleared property, and `@seedprotocol/query` leaves that empty value out of the seed. PermaPress uses
it for Remove on images ("Change request: a way to clear a property, starting with Image").

## Decision

**The reason is gone; `uid` stays.** Going back to the default colour still seals `accent: uid`.

- An absent `accent`, `uid` and any unknown value all draw the default (0216), so clearing would look
  the same on every page.
- Records already sealed with `uid` keep it. The renderer has to read `uid` either way.
- One write path for the colour picker: it always writes a value.

## Alternatives

- **Clear `accent` when the author picks the default.** Equivalent on screen, but adds a second write
  path and leaves two sealed forms of "default" in the wild. Not worth it while both draw the same.

## Consequences

- Comments that give "Seed can't clear" as the reason for `uid` are corrected, starting with
  `ACCENT_UID` in `packages/imprint/src/accent.ts`.
- If `uid` ever needs to mean something other than the default, this is the record to revisit.
