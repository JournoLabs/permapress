# 0288 — The licence name carries `rel="license"` and opens the licence; *Legal text* is a plain link

- **Status** — Accepted
- **Date** — 2026-11-07
- **Argued in** — no study — decided on the SDK's answer in
  "Reply to the SDK on `@seedprotocol/licensing`"
- **Supersedes** — in [0273](./0273-a-licence-is-read-in-the-record-panel.md): *Legal text carries
  `rel="license"`*
- **Extends** — [0273](./0273-a-licence-is-read-in-the-record-panel.md),
  [0265](./0265-the-host-head-carries-linked-data-from-the-record.md)

## Context

0273 put `rel="license"` on the record panel's *Legal text* link, which opens the licence's legal
text: for CC BY 4.0, the legalcode. The same decision has JSON-LD `license` and the
`Link: <IRI>; rel="license"` header name the licence's IRI. So the page named two targets for one
relation.

`getLicense` returns both. `iri` is the licence's own URL (`https://creativecommons.org/licenses/by/4.0/`
for CC BY 4.0), the usual target of `rel="license"`. The legal text is the module's pinned text.
For All rights reserved the SDK sets `iri` to the legal text's URL, so the two are the same address.

## Decision

**In the record panel's Licence row, the short name is an ink link to the licence's `iri` and
carries `rel="license"`. *Legal text* stays, opens the legal text, and carries no `rel`.**

- **The page names one target for the relation.** The name's `href`, JSON-LD `license` and the
  `Link` header all hold `iri`.
- **When `iri` and the legal text are the same URL**, as for All rights reserved, the row prints the
  name as the link and leaves *Legal text* out, rather than two links to one address.
- **With no `iri`**, the name prints unlinked, no element carries `rel="license"`, and the `Link`
  header and JSON-LD `license` are left out as 0273 leaves them out with no offer. *Legal text*
  stays.
- **Everything else in 0273's row stands:** name, deed sentence, *Legal text*, then the offer in
  `--seal` with **Copy**. The name is ink, not blue: it opens a licence, not a record (principle 1).

## Alternatives

- **Keep `rel="license"` on *Legal text*.** Rejected: the head and the panel would disagree about
  what the licence is, and harvesters reading the panel would take the legalcode for the licence.
- **Point the head at the legal text too.** Rejected: `iri` is what CC, search engines and the SDK's
  RDF writer use for the licence.
- **Drop *Legal text*.** Rejected: the legal text governs, and the deed says so; a reader checking
  the terms needs one click to it.

## Consequences

- The licence field in the authoring app (0270) is unchanged. It is not a public page and carries no
  `rel`.
- `prototype/permapress-imprint-licence-app.html` still shows *Legal text* as the licence link. It
  is not updated; this record governs.
- The record panel and the host head take `iri` from the same `getLicense` read, so no extra
  request.
