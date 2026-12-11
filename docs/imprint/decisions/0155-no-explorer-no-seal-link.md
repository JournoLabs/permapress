# 0155 — On a chain with no public explorer, the attestation prints without a link

- **Status** — Accepted
- **Date** — 2026-10-02
- **Argued in** — no study — decided in review ("Design: Permapress without a fixed chain")
- **Supersedes** — —

## Context

Every seal link has pointed at EAS Scan for Optimism Sepolia, hard-coded in three places (one of
them, Imprint’s, pointed at OP mainnet and couldn’t find our records). Permapress now reads its chain
from a profile, so the same build can seal on a local fork of OP Sepolia or on another chain. A local
fork has no public explorer: there is no URL a reader can open to see the attestation.

Two rules meet here. Blue means there is a record and you can check it yourself (principle 08). And
the product never offers an action it can’t perform (principle 03). A link to EAS Scan from a fork
opens a page that says the attestation doesn’t exist, which is worse than no link: it tells the
reader the record is false.

## Decision

**The chain profile carries two explorer bases, for addresses and for attestations. Either may be
`none`. When a base is `none`, nothing links to it.**

- **Record panel and identity header.** The attestation uid prints, shortened, in the same type and
  colour it has as a link, without the link.
- **Authoring app.** *View attestation on EAS* is absent from the item menu. Address rows keep Copy
  and drop the explorer icon.
- **The seal mark is unchanged.** There is still a record, and the uid printed beside it is what you
  check it with on that chain.

The profile is per host, from env (`VITE_CHAIN_*`, `PUBLIC_CHAIN_*`, desktop shell `CHAIN_*`). OP
Sepolia’s preset keeps EAS Scan and Etherscan.

## Alternatives

- **Keep linking to EAS Scan.** Rejected: on any chain but the one EAS Scan indexes, the link says the
  record isn’t there.
- **Hide the uid too.** Rejected: the uid is the record’s name. Without it, there is nothing to check
  with, even for someone running the chain.
- **Drop the seal mark on such chains.** Rejected: the record exists. A layout that changes with the
  deploy target makes a local fork a poor rehearsal of production.
- **Link to a local explorer or indexer.** Allowed, not required: set the base to it. Permapress
  doesn’t ship one.

## Consequences

- Imprint’s `easAttestationUrl` and the app’s `easAttestationViewUrl` return `null`; every caller
  handles it.
- RSS seal detection matches the profile’s attestation host as well as EAS Scan’s, so a feed written
  on a chain with its own explorer still round-trips.
- A production chain without a public explorer would print uids nobody can open. That’s a deploy
  choice this record allows but doesn’t endorse.
