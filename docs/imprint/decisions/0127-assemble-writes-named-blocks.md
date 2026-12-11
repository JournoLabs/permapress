# 0127 — Assemble writes named blocks; the author includes; the product writes the tags

- **Status** — Accepted; **Tag column superseded by [0174](./0174-html-is-an-h-entry.md)** (h-entry classes)
- **Date** — 2026-09-24
- **Argued in** — study 19 §05–§07, §09–§10, §12
- **Extends** — [0125](./0125-derive-assemble-are-transforms.md), [0119](./0119-html-is-archival-at-ingest.md)

## Context

When the html transform is assemble, the row grows a stack. The stack is form
sentences, not a well and not a guest. Body is the source they already chose.
Headline, dek, byline, and feature are the other mapped properties. We write the
HTML for each block so the stored fragment can stand alone on `arweave.net/{tx}`
without Imprint.

Study 19 left order open: include only (A), include and move (B), or a Mailchimp
stack (C). Phase 1 ships A. The map just left wires ([0121](./0121-feed-map-is-property-rows.md)).
Default order already matches the public head. B is one control later, not a
restudy. Do not lead with C.

## Decision

**The author includes named blocks. The product writes the tags. Phase 1 order is
fixed: headline, dek, byline, feature, body.**

| Block | Reads | Default in assemble | Tag |
| --- | --- | --- | --- |
| Headline | `title` | On | `<h1>` |
| Dek | `summary` | On when summary is mapped | `<p>` |
| Byline | authors + `datePublished` | On when either is mapped | `<p>Name · 12 March 2026</p>` |
| Feature | `featureImage` | Off | `<figure><img></figure>` |
| Body | the html source | On, required | the source HTML unchanged |

- Body cannot be off. Feature starts off: the photograph often already lives in
  the body; turning it on is how a feed without a body image still archives one.
- RSS `description` is a source, not a second dek. Two dek blocks would mean two
  summary fields, which the schema does not have.
- Empty mapped fields in a turned-on block omit the tag. We do not write an empty
  `<p>`. Speak that as a fact on the stack: *Dek omitted on this sample.*
- Byline is one sentence from lookup display names and formatted `datePublished`
  ([0108](./0108-date-published-is-author-dateline.md)). No octagon. No
  “Published.” The seal is a property of the name on a composed page.
- A byline template with chips is a later increment of this one block, not a
  general HTML editor.
- Preview of an assembled row is the document we would store ([0119](./0119-html-is-archival-at-ingest.md)).
  Page typesets that fragment in Imprint chrome. Headline appears because the
  block is on, not because we guessed. The public compositor still owns the host
  head and still drops a leading twin ([0093](./0093-compositor-owns-the-head.md)).
- Preview is the word **Preview** on the html row when assemble is on, same
  accessory as extract/file. It opens the mapped specimen guest on Page.
- No arrows, no grip, in Phase 1.

## Alternatives

B — include and move with words — legal later; not this month.
C — grips and drop gaps — legal as sugar on B; not the explanation of B.
A general HTML textarea with `{title}` everywhere — refused; the n8n node, and
how assemble collapses into an editor study.
Putting the seal in the stored fragment — refused; the artifact has to read
without Imprint.
Auto-map assemble for every html source — refused until a body-fragment
heuristic exists. Wrong for Ghost extracts that already carry a head.

## Consequences

- Principles 64, 66, 67. Host `AssembleStack` is a row expansion, not a guest.
- Persist `assemble.blocks` on the html edge. Default omits `feature`; includes
  `dek` / `byline` only when those properties are mapped.
- Pipeline `apply_resolve_mappings` must apply the same helper before Turn on
  seals assembled html. Until that sibling path calls the helper, do not offer
  assemble as a working author-facing transform that Preview would lie about.
- Open: Auto-map assemble heuristic; chip byline template (later increment).
