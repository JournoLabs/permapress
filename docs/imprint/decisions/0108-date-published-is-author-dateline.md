# 0108 — The byline dateline is `datePublished`. The seal time stays in the record.

- **Status** — Accepted
- **Date** — 2026-09-16
- **Argued in** — no study — decided in review (archive import / publisher chronology)
- **Supersedes** — principle **23**; the “dateline is the attestation timestamp” clauses of
  [0045](./0045-the-colophon.md), [0085](./0085-publish-unpublish.md), and
  [0094](./0094-record-is-asked-for.md)

## Context

Principle 23 made the public dateline the attestation timestamp so the page would never show a date
an author typed. That protects provenance, but it hides the chronology publishers need when they
bring old work onto the host: a piece that ran years ago seals *today*, and the byline then claims
today.

The seal time is already inherent in the attestation. It does not need to own the byline. What was
missing is a sealed author field for first-publication intent — the same fact schema.org names
`datePublished` on CreativeWork / Article.

## Decision

**Post gains `datePublished` (text, ISO 8601 date or datetime).** Canonical name follows
[schema.org/datePublished](https://schema.org/datePublished). Readers also accept common aliases
(`publishedAt`, `pubDate`, `published_at`, …) so foreign seeds and RSS shapes remain legible.

**The byline *Published {date}* uses `datePublished` when present and parseable.** Otherwise it
falls back to attestation `timeCreated`. The seal glyph on the name is unchanged.

**The record panel always names both chronologies:**

| Row | Source |
| --- | --- |
| Published | `datePublished` (or seal fallback) |
| Sealed | attestation `timeCreated` |
| Attestation | version / seed uid |
| Content | Arweave transaction when present |

Four rows remains the ceiling ([0045](./0045-the-colophon.md)). Seal data is never overwritten;
`datePublished` is author intent sealed with the post.

Post archive lists sort by resolved publish time. Publication and identity directory “latest child”
activity stays on seal time ([0061](./0061-public-publication-list.md)).

## Alternatives

- **Keep principle 23; put original run date only in prose.** Rejected: archive imports need a
  structured, shareable field, not a convention in the lede.
- **Byline uses `datePublished`; panel Date stays seal-only.** Rejected: readers who open the
  record deserve both facts without inferring from the attestation link.
- **Replace seal time everywhere with `datePublished`.** Rejected: the checkable filing time must
  remain visible.

## Consequences

- Principle 23 is withdrawn. The uneditable date on the page is the **Sealed** row, not the byline.
- [0085](./0085-publish-unpublish.md)’s vocabulary stands; only its dateline clause is superseded.
- Marketing schema sketches use `datePublished`, not `publishedAt`.
