# 0186 — An identity's banner comes from its seed, never from the feed

- **Status** — Accepted
- **Date** — 2026-10-07
- **Argued in** — no study — decided in review, recording what shipped. Closes open question 14
  (study 09 §10).
- **Supersedes** — —
- **Extends** — [0062](./0062-identity-page-is-a-live-index.md), [0082](./0082-public-reads-via-query.md),
  [0102](./0102-host-gateway-is-a-map.md)

## Context

Study 09 found that the Seed RSS feed has no `coverImage` for an identity. Every writer a reader
discovered *in the app, through the feed* got a wash band, while the same writer's public page could
show a photograph. Open question 14 asked which way to go: have the feed carry the field, or accept
that discovery inside the app is permanently plainer than the public page. It warned against
arriving at the second answer by not noticing.

The answer arrived through two changes that were shipped for other reasons:

- The in-app Network reader, the only RSS-backed surface that drew network identities, was
  quarantined on 2026-09-04 (`0e5a11c`). It is not routed and not built
  (`packages/app/src/quarantine/network/README.md`). Readers discover writers on the public host
  ([0102](./0102-host-gateway-is-a-map.md)).
- The public identity page reads the identity head from EAS through `@seedprotocol/query`
  ([0082](./0082-public-reads-via-query.md)). It draws the attested `coverImage` when the seed has one
  (`packages/reader/src/components/IdentityHeader.tsx`) and the wash when it doesn't.

## Decision

**An identity's banner is the `coverImage` attested on its seed, read from EAS. The feed does not
carry a banner, and no surface takes one from it.**

- Any surface that shows an identity it knows only from the feed draws the wash band.
- To show the photograph, a surface resolves the identity's seed head (0082). It never guesses one
  from the feed, the network, or a generated pattern (principle 18).
- There is no Seed feed ask for an identity `coverImage`.

## Alternatives

- **Add `coverImage` to the feed.** Refused. Every Seed client would have to agree on the field, and
  it would be a second copy of a value the seed already attests. A copy can disagree with the record
  it copies. Then a reader who checks the attestation finds a different banner from the one they
  were shown.
- **Make discovery plainer on purpose and say nothing.** That is the outcome question 14 warned
  against. This record exists so the plainer outcome is written down as a choice.
- **Generate a banner for feed-only identities.** Already refused by principle 18 and
  [0062](./0062-identity-page-is-a-live-index.md): never generate the banner.

## Consequences

- Open question 14 closes. The `coverImage` on network identities section leaves
  [`schema-gaps.md`](../schema-gaps.md).
- If in-app discovery comes back, it reads identity heads through query wherever it wants banners,
  at the cost of one read per identity. A feed-only list stays on the wash. The quarantined reader is
  not re-mounted as it is.
