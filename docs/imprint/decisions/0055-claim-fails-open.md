# 0055 — Premium detection fails open to the default layout

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 11 §04
- **Supersedes** — —

## Context

A publication exists on EAS and Arweave whether or not PermaPress has ever heard of it. Billing is
a Stripe subscription on a wallet (`usePremiumEntitlement`: `active` or `trialing`). Custom layout
is a privilege we can only grant to a publication we can name as a subscriber's. Those are two
systems, and the page has to look up the second without ever depending on it for the first.

`fetchBillingStatus` returns a wallet's subscription. It does not know about publications.

## Decision

The renderer looks up `publicationSeedUid → { known, premium, theme? }` against PermaPress's own
store, after the EAS probe that resolved the slug.

| state | layout |
| --- | --- |
| unknown (no account row) | default Imprint |
| known, not premium | default Imprint |
| known, premium (`active` / `trialing`) | theme overlay, [0057](./0057-premium-restyles-this-page.md) |

**Detection fails open to the default.** If the lookup times out, errors, or returns nothing, the
page is Imprint. Custom chrome is a privilege we apply when we are sure, not a dependency we stall
on.

Unknown and not-premium are indistinguishable to a reader. The detection decides *which
typesetting*, never *whether to typeset*. An unknown publication is not a 404 and not a claim
interstitial.

The claim is off-chain. A commercial relationship is not written into the attestation, and a lapsed
subscription is not a new version of the publication.

## Alternatives

- **Fail closed** (show an error if billing is down). Rejected: the record is on the chain. A page
  that cannot be typeset because invoicing is down has forgotten what it is.
- **Put premium status on the seed.** Rejected: billing is allowed to be temporary. The record is
  not.
- **Treat unknown publications as second-class.** Rejected: the network is open. The default is the
  page, not a watermark.

## Consequences

- Needs a read that does not exist: publication seed uid to account to Stripe status. See
  [`schema-gaps.md`](../schema-gaps.md).
- A premium theme that lived only in our database dies with us, which is honest —
  [0046](./0046-typesetting-not-in-the-record.md).
- Principle 33.
