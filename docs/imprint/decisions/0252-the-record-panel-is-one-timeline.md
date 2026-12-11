# 0252 — The record panel is one timeline, and every part of the record hangs off a row

- **Status** — Accepted; Inclusion rows wait on the host reading Inclusions ([0257](./0257-the-record-as-read-from-real-posts.md))
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review of `prototype/record-panel-study` (direction A of three)
- **Supersedes** — the four-row ceiling in [0045](./0045-the-colophon.md) and
  [0094](./0094-record-is-asked-for.md); the *attestation row* in
  [0135](./0135-a-post-may-be-in-many-titles.md) (Inclusions stay, as rows)
- **Extends** — [0094](./0094-record-is-asked-for.md), [0155](./0155-no-explorer-no-seal-link.md),
  [0160](./0160-sealed-leaves-the-copy.md)

## Context

The panel prints one attestation, the Version if there is one and otherwise the Seed, and one
Arweave link. A reader can't check the Seed and the Version together, can't see the stored files of
an earlier version, and can't see where an imported post came from.

Printing all of that as labelled rows breaks the four-row ceiling and produces the block explorer
0045 warned about. The ceiling existed to stop that look, so the answer has to stop it some other
way.

## Decision

**The panel is a short head, then one list of what happened to this post, newest first. A row is
collapsed until it is asked for, and its proofs sit under it.**

- **The head:** Original (when the post has one, [0256](./0256-the-original-page-is-the-authors-citation.md)),
  Published, Seed, Signed by, Network. Each attestation has a link and Copy.
- **History rows,** in time order: each Publish
  ([0253](./0253-a-history-row-is-a-publish.md)), each live Inclusion, then how the post arrived
  (imported, or from the author's feed).
- **A collapsed row** prints a date, a tag where one is true (*Current*, *First sealed*) and what
  changed, named by property. It prints no word counts, which would need both bodies on every post
  page.
- **An expanded Publish row** prints the Version attestation, the property attestations that Publish
  made, the Arweave transactions, *What changed* and *Read this version*. A `patch` row says it
  shares its Version with the row below.
- **An Inclusion row** prints the title, the version it shows and the Inclusion attestation.
- **The label is a section label with a rule through it,** not a tab (principle 07). Disclosure is
  `<details>`: the panel stays the same bytes for everybody and works without script.
- **Attestation links are `--seal`,** because they are records a reader can check (principle 08).
  **Arweave links and the original page are ink,** as in 0199: blue is the record, not the stored
  bytes. Today's panel prints attestations in ink, so this changes it.
- **0155 still holds:** with no explorer, a uid prints without a link.
- **The oldest Publish row is the *Sealed* time** (0160). *Published* in the head is the author's
  dateline. Where they differ, both are on the panel under their own names.
- **The current version's row opens expanded.** The rest start collapsed.

## Alternatives

- **Sections per kind of proof (direction B).** The most literal answer, and the closest to an
  explorer: a reader meets hashes before knowing what they prove.
- **A plain summary with a *Check this record* walkthrough (direction C).** Reads well, but puts the
  proofs a level down and restores the explanatory prose 0094 removed.
- **Keep four rows and link out.** Rejected: the Seed, the Version and the earlier files are what
  was asked for.
- **Tabs for Record and Versions.** Rejected by principle 07.

## Consequences

- `RecordPanel` takes the changelog, Seed uid, attester and Inclusions; the post routes have to
  fetch them. Row data comes from EAS, so it adds no Arweave read to a post page.
- The panel scrolls on long histories. Principle 76 applies: rows at every size, folded in place
  with *Show all*.
- Premium still can't restyle it ([0057](./0057-premium-restyles-this-page.md)).
- The panel needs a phone check once built. At 390px the two-column proof rows are the tight part.
