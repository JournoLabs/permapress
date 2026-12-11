# 0217 — A new record's colour is a family from the start. Its first Publish seals the family, so only the shade moves

- **Status** — Accepted
- **Date** — 2026-10-22
- **Argued in** — no study — decided in review
- **Supersedes** — in [0216](./0216-colour-comes-from-the-uid.md), *Drafts*
- **Extends** — [0215](./0215-a-publication-picks-a-colour-family.md), [0216](./0216-colour-comes-from-the-uid.md),
  [0178](./0178-the-editor-edits-the-body.md)

## Context

A record has no seed uid until its first Publish. EAS computes the uid on chain as a hash over the
attestation, including `time`, which is the timestamp of the block it lands in
(`EAS._getUID`, eas-contracts 1.7.1). Nothing off chain can know it in advance.

Under 0216 a draft's default colour is hashed from its local id and is replaced by the uid's colour
at the first Publish. The two hashes are unrelated, so the colour does not shift; it jumps. A
publication can go from green to crimson, an identity to any hue. A draft whose owner picked a family
only moves its shade inside the family, a few degrees of hue, because the family name is what is
sealed (0216).

So the jump can be avoided by making every new record's default a family too.

## Decision

**A new record's default colour is one of 0215's nine families, chosen from its local id. If the
owner has not picked one by the first Publish, that family is sealed as `accent` before the
attestation. After the uid exists only the shade moves inside the family.**

- **The draft's family:** `ACCENT_FAMILIES[hueOf(normalisedLocalId) % 9]`, with the shade set from
  the local id as 0215 sets it from the uid. The draft's band, mark and Colour row all draw it.
- **The first Publish:** a `beforePublish` step, the hook `assemblePostArchive` already uses (0178),
  writes the draft's family to `accent` when `accent` is absent and the record has never been
  published. It never overwrites a family the owner picked, a `uid` they picked, or any value on a
  record that has been published before.
- **The Colour row on a draft** shows that family selected. Its last line reads *The shade is set
  when you first publish.* **This title's colour** (or identity's, or portfolio's) is still offered;
  on a draft it says *Set by the uid when you first publish, so it can't be shown yet*, and picking
  it seals `uid`.
- **Published records without `accent`** keep the default 0216 gives them: 0087's six for a
  publication, 0021's ground from the uid for an identity or portfolio. Nothing already published
  changes colour because of this record.

## Alternatives

- **Pre-compute the uid.** Not possible: it hashes the block timestamp.
- **Leave the jump (0216).** Every draft that keeps its default changes to an unrelated colour on its
  first Publish, the moment the author is most likely to be looking.
- **Seal the draft's exact colour as a hex.** 0216 refused hexes: a hex from a local id fails the
  check against the uid. A family name means the same thing before and after.
- **Draw drafts in a neutral colour until the first Publish.** No jump, but the author arranges the
  band and mark against a colour that isn't theirs, which defeats 0214's head on manage.

## Consequences

- New records sealed through PermaPress always carry `accent` after their first Publish. Only records
  published before this ships, or by another Seed client that doesn't run the step, rely on the
  absent-value default.
- The product seals a value the owner didn't choose. It is the colour they were shown while drafting,
  and the picker can change it at any later Publish.
- A local id disagrees between devices (0087). If a draft is open on two devices, each may show a
  different family, and the device that publishes first seals its family.
- `@permapress/imprint` gains `draftAccentFamily(localId)`. `resolveAccent(kind, id, accent)` takes
  the local id for a draft and the uid otherwise. Tests: the step seals only when `accent` is absent
  on a never-published record; it leaves a pick, `uid` and published records alone; a sealed family
  draws a shade inside its range for both the local id and the uid.
- Publication, identity and portfolio manage pass the step as `beforePublish` alongside any they
  already have.
