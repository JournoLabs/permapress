# 0272 — A licence is an offer attested with the Version, only when it changes

- **Status** — Accepted; the offer mechanics wait on "Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`". **The rule for which offer a version carries, the session-key bullet and the `licenseTerms` consequence superseded by [0287](./0287-a-licence-offer-governs-from-its-content-time.md).**
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review against the `@seedprotocol/licensing` design report
  (2026-10-12)
- **Supersedes** — the `license` property in [schema-gaps](../schema-gaps.md#kind-language-and-licence-on-post)
- **Extends** — [0077](./0077-publish-starts-a-run.md), [0129](./0129-estimate-is-a-fact-beside-publish.md),
  [0211](./0211-a-pin-is-a-version-and-a-time.md), [0271](./0271-the-publication-holds-the-default-licence.md)

## Context

PermaPress planned a `license` property on Post holding an SPDX id. The Seed licensing design
attaches a licence as attestations beside the Seed and never as a model property: property schemas
are global, and a `license` property would collide across every app that defines one. Its
`licenseOffer` names the Seed, is attested by the Seed's attester, and is irrevocable for an open
licence.

Two things in that design conflict with 0271:

- **An offer with `versionUid = 0` covers the current version and every future one.** It is
  irrevocable, so an author who once published under CC BY could never publish a later version
  under anything else.
- **Pinning `versionUid` doesn't pin the text.** A `patch` Publish changes the words under the same
  version uid (0211).

## Decision

**A post's licence is a `licenseOffer` attestation, not a property. A version carries the licence
named by the newest offer from the Seed's attester attested at or before that version@time.**

- **Publish attests an offer only when the licence differs from the one in force.** A post that
  keeps CC BY across ten patch Publishes has one offer. A change attests a new offer, which governs
  that version and later ones. Earlier versions keep theirs: a new offer supersedes for later
  versions and never revokes an earlier one.
- **Leaving an open licence attests a reserved-rights offer.** A post never openly licensed attests
  nothing for All rights reserved.
- **The offer goes in the same batch as the Version attestation**, so a version never exists
  without the licence it was published under. If the batch fails, the run fails at Attesting, and
  is retried like any other failed run.
- **The run keeps its three steps** (principle 46). The inspector lists the offer with the other
  attestations: *Licence · CC BY 4.0*.
- **The estimate panel** (0129) gains *Licence · Covered*, or its cost, when the Publish attests an
  offer, and no row when it doesn't. The dollars beside Publish need no other change.
- **Auto-publish session keys** carry permission for the licence schemas. They sign for the
  author's smart account, which is the Seed's attester, so the SDK's ownership check accepts their
  offers.

## Alternatives

- **A `license` property on Post.** Rejected: it collides with the SDK's global property schemas,
  and the SDK's RDF and archive writers can read the offer instead.
- **An offer on every Publish.** Rejected in review: more attestations for the same answer, and a
  reader resolving by time gets the same licence.
- **The offer from `onPublished`, after the Version.** Rejected: a failed second step leaves a
  published version with no licence. The SDK report proposes this route; the handoff asks for the
  batch instead.

## Consequences

- The schema gap *Kind, language and licence on Post* loses its licence. Kind and language stay
  properties.
- Every read of a licence passes the version and the time (0273), and resolves through
  `@seedprotocol/query`.
- The catalogue's `licenseTerms` records need to exist on each chain before the first Publish that
  names them (handoff ask 7).
- The field (0270) doesn't ship before Publish can attest the offer. A choice that seals nothing
  is an action the product can't perform (principle 15).
