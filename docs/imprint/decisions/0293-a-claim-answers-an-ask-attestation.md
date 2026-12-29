# 0293 — A claim answers an Ask attestation, and ending it is a revocation

- **Status** — Accepted; the host's note of *Not now*, and ending a claim by its own Ask alone,
  **superseded by [0348](./0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)**
- **Date** — 2026-11-08
- **Argued in** — no study — decided in review, preparing
  "Request: read claims on stand-in identities"
- **Supersedes** — [0247](./0247-a-stand-in-is-claimed-by-ask-and-agree.md)'s Ask and Claim rows,
  *Cancel ask*, *Not now* spending the link, and a Claim revocable by either signer;
  [0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)'s *One confirm signs both sides*
- **Extends** — [0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md),
  [0132](./0132-inclusion-needs-both-sides.md) (Ask and Agree), principle 20 (Undo)

## Context

0247 made the Ask a signature the owner keeps as a host row, and the Claim one attestation carrying
the owner's and the contributor's signatures, submitted on the owner's delegated signature and
revocable by either signer. EAS can do neither:

- A delegated attestation signs the attestation's data. The owner signs the Ask before the
  contributor has chosen an identity, so the identity uid it would have to cover doesn't exist yet.
- Only an attestation's attester can revoke it. A Claim the contributor attests can't be revoked by
  the owner.

Keeping the Ask as a signature means a Claim attested by the contributor that carries the owner's
signature, plus a second record, a Claim end, so the owner can end it. The signature also has to be
checked by every reader, and a stand-in made by a managed account (0251) is a smart account, whose
signatures are ERC-1271 and need a chain read to check.

## Decision

**The Ask is an EAS attestation by the stand-in's attester. The Claim is an attestation by the
contributor that references the Ask. Either side ends the claim by revoking its own attestation.**

| record | attester | refUID | fields |
| --- | --- | --- | --- |
| Ask | the stand-in's attester (the owner's wallet or their managed account) | the stand-in | `address key`; revocable |
| Claim | the contributor | the Ask, or the stand-in (below) | `bytes32 identity`, `bytes key_signature`; revocable |

**The link carries a key, so only its holder can claim.** An Ask on EAS is public, and a Claim
waiting in the mempool is too. If the Ask alone authorised a Claim, anyone watching could claim
first. So when the owner asks, the browser makes a one-off key pair. The Ask records the key's
address; the private key goes only in the link, after the `#`, so the host never receives it. The
Claim carries the key's signature over (Ask uid, identity uid, the Claim's attester). Someone who
copies a Claim from the mempool can't reuse the signature, since it names the contributor's wallet,
and can't make their own without the key.

**A Claim is live when all of these hold:**

1. it isn't revoked;
2. its Ask isn't revoked, and the Ask's attester is the stand-in's attester;
3. `key_signature` recovers to the Ask's `key` over (Ask uid, `identity`, the Claim's attester);
4. the Claim's attester also attested `identity`;
5. it is the first Claim on that Ask, revoked or not, so a link works for one wallet, once;
6. it is the newest Claim for the stand-in that passes 1–5.

**The owner's own identity needs no Ask** (0251's **That's {identity}**). A Claim whose refUID is the
stand-in itself, attested by the stand-in's attester, is live under rules 1, 4 and 6, with an empty
`key_signature`. One confirm attests it.

**What changes in 0247's flow:**

- **Ask.** **Sign and copy link** attests the Ask. The confirm's first line reads *Your wallet
  records the ask now. When {name} agrees, their identity is shown on your {n} posts by {name} and on
  your next ones. No post is republished.* The rest of the confirm is 0247's.
- **Cancel ask** revokes the Ask. The link stops working.
- **Not now** records nothing and leaves the Ask live, so the link still works if the contributor
  changes their mind. The host notes it so the owner's row can say *{name} said not now*, with
  **Cancel ask**.
- **Agree** publishes the identity if it's new, then attests the Claim from the contributor's wallet.
- **End the claim** (the owner) revokes the Ask. **Give back the byline** (the contributor) revokes
  the Claim. Each runs behind 0247's 4-second Undo with 0247's toast. To claim again after either,
  the owner asks again: a new Ask and a new link.
- **For the owner's own identity**, **End the claim** revokes the Claim, which the owner attested.

Everything else in 0247 stands: the claim page, the 301 from a claimed stand-in, moving the lookup
entries, and no post republished.

## Alternatives

- **Keep the Ask a signature (0247), with a Claim end record.** Refused. Two records for the claim's
  liveness instead of one, a signature every reader has to check, ERC-1271 checks for managed
  accounts, and the Ask invisible on EAS until someone claims it.
- **An Ask that names the contributor's wallet.** Refused. PermaPress has no address for the
  contributor when the owner asks, which is why the Ask is a link.
- **A secret hash in the Ask, revealed in the Claim.** Refused. The revealed secret sits in the
  mempool before the Claim lands, and anyone can copy it into a Claim of their own.
- **0.8.1's encryption-key binding, a key derived from the identity.** Not needed. It solves proving
  an account's key; here the key belongs to the link, not to anyone's identity.

## Consequences

- Schemas: Ask and Claim, each registered with the zero resolver and revocable, found by the UID of
  their definition as Seed's ADR 0035 has every read do. Rules 2–6 are checked by readers, not on
  chain. [`schema-gaps.md`](../schema-gaps.md#stand-ins-and-claims).
- Asking is now an attestation and cancelling one a revocation, where 0247 had a free signature and a
  deleted host row. Who pays is open question 24, as for Inclusion.
- The Ask is public. Anyone reading EAS can see that a publication asked someone to claim a
  stand-in, but not whom.
- The key in the link is the only thing that lets someone claim. A link the owner sends to the wrong
  person is claimable by them, as in 0247; the owner ends the claim and asks again.
- API: no Ask host row. The host keeps only the *said not now* note, keyed by Ask uid.
- `@seedprotocol/query` applies rules 1–6 when it reads claims:
  "Request: read claims on stand-in identities". It checks a plain ECDSA signature by
  a fresh key, never ERC-1271.
