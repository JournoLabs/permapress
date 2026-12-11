# 0087 — Publication accent is derived from the seed uid by default

- **Status** — Accepted; *An optional sealed `accent` … may be added later* **superseded by
  [0215](./0215-a-publication-picks-a-colour-family.md)**
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (public web tier Phase 1)
- **Supersedes** — [0012](./README.md)

## Context

[0012](./README.md) required an author-chosen accent from six fixed values, locked once assigned, and
therefore a sealed `accent` field on Publication. The public masthead, reader-card kickers, and every
publication mark need a colour before that picker exists. Deriving from a display name would recolour a
title on rename. Deriving from a local Dexie id would disagree between devices.

The six audited `--pub-*` values already skip the seal hue band ([0011](./0011-reserve-hue-band.md),
[0040](./0040-pub-1-0d7e57.md)). Continuous `hsl` generation is the avatar formula — a different
contrast job — and must not replace the publication palette.

## Decision

**The default publication accent is one of the six locked `--pub-*` colours, indexed by a hash of the
publication seed uid.**

- Normalise the uid: strip a leading `0x` if present, lowercase.
- Hash with the same `hueOf` string fold used for avatars; take `hash % 6`.
- Never hash a name, slug, or local id.
- A logo still replaces the colour in the mark slot ([0002](./0002-locked-slot-true-fallback.md)).
- An optional sealed `accent` (enum `0–5` or the hex) may be added later. The renderer is
  `data.accent ?? derived(seedUid)`.

## Alternatives

- **Wait for a sealed `accent` field.** Rejected: blocks every public page that needs a mark or kicker.
- **Author picks at creation, lock forever (0012).** Deferred as a later product surface, not a
  prerequisite for the host.
- **Continuous hue from the uid.** Rejected: kicks outside the audited palette and can land near seal
  blue without the six-colour skip.

## Consequences

- Schema-gaps “`accent` on Publication” no longer blocks display.
- App and host must share one helper. Input is always the full seed uid.
- [0011](./0011-reserve-hue-band.md) stands; the six colours already respect it.
- Open question #11 (six accents as a ceiling) is unchanged: the logo remains the escape hatch for a
  seventh brand.
