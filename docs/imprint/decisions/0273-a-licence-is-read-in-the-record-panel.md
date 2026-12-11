# 0273 — A post's licence is read in the record panel and the host head, never after the prose

- **Status** — Accepted. **The `rel="license"` clause superseded by [0288](./0288-rel-license-is-on-the-licence-name.md).**
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review. Click-through: `permapress-imprint-licence-app.html`
- **Supersedes** — 0265's *Language, licence and kind wait for their properties*, for licence only
- **Extends** — [0094](./0094-record-is-asked-for.md), [0252](./0252-the-record-panel-is-one-timeline.md),
  [0253](./0253-a-history-row-is-a-publish.md), [0265](./0265-the-host-head-carries-linked-data-from-the-record.md),
  [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md)

## Context

A reader who wants to republish a post needs to know its licence. Search engines and harvesters
read it from JSON-LD and Signposting. 0094 ends a published post when the prose ends, and 0252
puts the facts of the record in the panel the dateline opens. 0265 left licence out of the head
until Post had a property for it, which 0272 replaces with an offer.

## Decision

**The licence is a fact of the record. It prints in the record panel's head and in the host head.
The page after the prose is unchanged.**

- **The panel head gains a Licence row after Published:** the short name (*CC BY 4.0*), then the
  deed sentence, then *Legal text*, all in ink. Under them, the offer attestation in `--seal` with
  **Copy**, because the offer is a record the reader can check (principle 08). With no explorer,
  the uid prints without a link (0155). *Legal text* carries `rel="license"`.
- **With no offer, the panel has no Licence row,** as Original is left out when there is none. The
  host does not print *All rights reserved* for a licence nobody attested: that would be the host
  taking a legal position for the author. A reserved-rights offer prints *All rights reserved*.
- **A Publish row whose version changed the licence** names it in what changed
  (*Licence: CC BY 4.0 → All rights reserved*). Its expanded proofs include the offer.
- ***Read this version* resolves that version's own licence** by 0272's rule, so an older version
  shows the licence it was published under.
- **The host head, amending 0265:** JSON-LD `license` holds the licence's IRI, and the response
  sends `Link: <IRI>; rel="license"`. Both are left out when there is no offer. RSS we emit carries
  `creativeCommons:license` per item.
- **Cards and directories carry no licence mark.** Nobody browses a directory by licence, and a
  mark on every card is chrome (principle 05).
- **Caching needs nothing new.** A published version's licence never changes. A new licence arrives
  with a new Publish, which pages already pick up under Phase 1 caching.

## Alternatives

- **The short name beside the dateline on open-licensed posts.** Offered in review and not chosen:
  republishers would see it without opening the panel, but the dateline is the panel's control and
  a second fact in it makes two controls in one line.
- **A licence line or CC badge after the prose.** Rejected by 0094.
- **Print *All rights reserved* when there is no offer.** Rejected: the record doesn't say it.

## Consequences

- `@seedprotocol/query` needs a licence read taking a version and `asOf` (handoff ask 6). The site
  doesn't decode EAS itself (0082).
- The JSON-LD builder and the Signposting header take the licence from the same read the panel
  makes. No extra request beyond it.
