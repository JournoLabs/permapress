# 0287 — An offer governs the text attested after it, and a licence changes only by a new offer

- **Status** — Accepted; offers onchain wait on the SDK ("Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`")
- **Date** — 2026-11-07
- **Argued in** — no study — decided against the SDK's reply to
  "Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`" (2026-11-07)
- **Supersedes** — in [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md): the rule
  for which offer a version carries, the session-key bullet, and the consequence that catalogue
  `licenseTerms` must exist on each chain
- **Extends** — [0085](./0085-publish-unpublish.md), [0211](./0211-a-pin-is-a-version-and-a-time.md),
  [0228](./0228-publish-runs-only-through-the-modular-executor.md), [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md)

## Context

0272 said a version carries the newest offer attested at or before its version@time. Our handoff's
ask 1 put the same rule as "at or before that version's attestation time". The SDK adopted the rule
but keyed it on content time instead: keyed on when the Version was created, text patched in after a
switch to All rights reserved would read as covered by the old open licence.

The SDK's reply also settled three mechanics 0272 assumed otherwise:

- **Offers are revocable.** The Seed executor forces every attestation in a publish batch to be
  revocable, and PermaPress always publishes through the executor (0228). An open offer can't be
  attested `revocable=false`.
- **Catalogue terms are never attested.** Attestation uids aren't deterministic, so the catalogue's
  eight licences resolve by `termsHash` from the package, and each offer also carries its `spdx`
  id. Only terms outside the catalogue get a `licenseTerms` attestation.
- **Session keys need nothing added.** A session key's only approved target is the executor module,
  which attests whatever schemas the batch carries.

And it declined to read the licence in force on every Publish, which leaves the skip in 0272 to us.

## Decision

**A version@time carries the newest valid offer on its Seed attested at or before the newest
attestation that version@time shows. A revoked offer ends at its revocation time, as if a
reserved-rights offer had been attested then. A licence changes only by attesting a new offer.**

- **Content time, not Version time.** For a pin, the time is the newest attestation the pin shows,
  not its `asOf`. An offer in the same batch as the property attestations has their time and governs
  them.
- **PermaPress never revokes an offer.** Leaving an open licence attests the reserved-rights offer
  (`LicenseRef-seed-all-rights-reserved-1`), as 0272 says. Unpublish keeps revoking the Seed only
  (0085), and never the offers on it.
- **The offer names its Version through `refUID`,** which the executor sets to the batch's Version.
  It has no `versionUid` field.
- **Publish decides whether to attest from the licence in force on the network,** read through
  `@seedprotocol/query` when the run starts, not from the app's record of its own last Publish. A
  version sealed by another Seed client can have changed the licence. If the read fails, the run
  attests the offer: an extra offer naming the licence in force changes nothing a reader resolves.
- **The models hold SPDX ids only.** `Publication.defaultLicense` and the post's own choice store the
  SPDX id. Publish gets the `termsHash` from the catalogue (`bySpdx`); the SDK's tests fix the hashes
  of the eight licences.

## Alternatives

- **Key on Version time, as our ask 1 worded it.** Rejected for the SDK's reason: a patch after a
  switch to All rights reserved would read as openly licensed.
- **Key on the pin's `asOf`.** Rejected: an offer attested after the pin's newest attestation but
  before its `asOf` would cover text it was never attested with.
- **Skip the offer by the app's own record of the last Publish.** Rejected: correctness would depend
  on every Publish of the Seed going through this app, the same trap as push invalidation.
- **Attest an offer on every Publish.** Still rejected, as in 0272.

## Consequences

- Publish needs `getLicense` before the field ships, as well as `publish({ licenseOffer })`.
- 0273's per-version reads need `getLicense` to take a version and a time. The SDK's planned
  signature takes only `seedUid`; "Reply to the SDK on `@seedprotocol/licensing`"
  asks for the rest, so the rule is applied by the SDK and not re-implemented in the site.
- Registering the `licenseOffer` schema in seed-protocol's base schemas replaces 0272's
  per-chain `licenseTerms` as the setup step before the first Publish that attests an offer.
- An open licence stays irrevocable for what was published under it by this rule, not by EAS: a
  revocation only ends the offer from then on.
