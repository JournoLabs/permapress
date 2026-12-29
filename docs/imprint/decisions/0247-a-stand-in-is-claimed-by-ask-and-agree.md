# 0247 — A stand-in is claimed by Ask and Agree, and no post is republished

- **Status** — Accepted; the Ask, for an identity the owner's wallet attested, **superseded by
  [0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)** (one confirm signs both sides);
  the Ask and Claim rows, *Cancel ask*, *Not now* and ending a claim **superseded by
  [0293](./0293-a-claim-answers-an-ask-attestation.md)** (the Ask is an attestation); the claim page's
  host, moving lookup entries, the free claim and copying on Sign **superseded by
  [0348](./0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)**
- **Date** — 2026-10-28
- **Argued in** — no study — mockup `prototype/permapress-imprint-stand-in-claim-app.html`
  (steps 5–14)
- **Supersedes** — —
- **Extends** — [0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md),
  [0132](./0132-inclusion-needs-both-sides.md) (Ask and Agree, host rows, both signatures),
  [0185](./0185-assigning-a-name-is-not-a-map-edit.md) (the entry moves without a pause),
  [0211](./0211-a-pin-is-a-version-and-a-time.md) (pins keep naming the stand-in),
  [0084](./0084-identity-url-slug-trunc.md) (identity URLs), [principle 20](../principles.md)

## Context

A stand-in (0246) is the publication's record, not the contributor's. When Jane Doe has an identity
of their own, the posts should name it. Every post that names the stand-in is a published version, and
some are pinned in other titles (0211), so nothing about the posts themselves can change without a
new version of each.

Two people have to agree. The publication shouldn't be able to put its posts on someone's identity
page without them (the hole 0132 closed for Inclusion), and a contributor shouldn't be able to take
a publication's byline without the publication.

## Decision

**A claim is an attestation that names the stand-in and the contributor's identity and carries both
signatures: the owner's from the Ask and the contributor's from Agree. Hosts read it when they
assemble a record. No post is republished.**

| fact | what it is | who writes it |
| --- | --- | --- |
| Ask | A host row. The owner's signature over (stand-in uid, publication uid). A single-use link, usable by one wallet, once. | the owner, via **Ask {name} to claim it** |
| Claim | An EAS attestation naming (stand-in uid, identity uid) and carrying both signatures. | submitted on the owner's delegated signature when the contributor agrees, as 0132's Inclusion is |

- **Ask.** The confirm reads *Your wallet signs the ask now. When {name} agrees, their identity is
  shown on your {n} posts by {name} and on your next ones. No post is republished.* and *Send the
  link however you reach {name}. One wallet can use it, once. If the wrong person claims it, you can
  end the claim.* Action **Sign and copy link**. PermaPress has no address for the contributor, so it
  sends nothing.
- **While asked.** The stand-in's row reads *{n} posts · Asked to claim {date}. Waiting for {name}.*
  with **Copy link** and **Cancel ask**. Cancel deletes the host row and spends the link.
- **The claim page** is on the host at `/claim/{id}`, readable signed out. It shows the byline and
  the posts, and says what claiming does: *Your identity is shown on these {n} posts, and on
  {publication}’s next posts by {name}. The posts stay {publication}’s: you can’t edit or unpublish
  them. You can give the byline back later, and so can {publication}.* **Connect** to answer.
- **Choosing the identity.** Signed in, the contributor picks one of their identities or **Make my
  identity**, named however they like; the name needn't match the stand-in's. The cost line reads
  *About $0.01 to publish your identity. Claiming itself costs you nothing.* Verbs are 0132's:
  **Agree** and **Not now**.
- **Agree** runs in place: the new identity is published (their wallet, their cost), then the claim
  is attested. The page ends *{publication}’s {n} posts by {name} now name {identity}, and its next
  ones will too.*
- **After the claim.**
  - Bylines and the post page print the contributor's identity, with no *kept by* line. The record
    still names the stand-in; the host resolves the claim when it reads.
  - The stand-in's URL is a 301 to the contributor's identity page, which lists the publication's
    posts with their own. Links copied while it was a stand-in keep working.
  - The owner's stand-in row becomes a fact: *Claimed by {name} · {wallet} · {date}. Your {n} posts
    by {name} name {name}’s own identity.* with **View page** and **End the claim**.
  - The authors lookup entries that named the stand-in move to the contributor's identity on their
    own (the owner agreed when they asked). It is an entry change, so Auto-publish keeps running
    (0185). Later items name the contributor's identity directly.
- **Not now** is not a record (0132). The host row is deleted, the link is spent, and the stand-in
  carries on. The page reads *Nothing was recorded.* The owner's row says *{name} said not now* and
  can ask again.
- **Ending a claim.** Either side can: the owner with **End the claim**, the contributor with **Give
  back the byline** on their identity. It revokes the claim attestation behind a 4-second Undo
  (principle 20): *Claim ended. {publication}’s posts by {name} show the stand-in again.* The posts go
  back to the stand-in, the 301 stops, and the lookup entries the claim moved go back to the
  stand-in, so later items don't name someone who gave the byline back. Nothing is republished.

## Alternatives

- **Revoke and republish every post under the new identity.** Refused, as in 0246: a new version and
  a cost per post, pins in other titles left on the old identity, and the stand-in's page a 404
  (0081).
- **The owner reassigns the stand-in's posts without asking.** Refused. It puts a publication's
  posts on a person's identity page without their consent, the hole 0132 closed.
- **The contributor claims without an Ask.** Refused. Anyone with the right name could take a
  publication's byline. The Ask is what makes the claim the publication's word too.
- **Transfer the stand-in seed to the contributor's wallet.** Refused. Seeds don't change attester,
  and the stand-in's history (*kept by*) would then be wrong.
- **The claim as a field on the contributor's identity.** Refused. One signature only, and the
  publication's side would be invisible to anyone reading EAS.

## Consequences

- Schema: a Claim attestation schema (stand-in uid, identity uid, owner signature, contributor
  signature), one live claim per stand-in, revocable by either signer
  ([`schema-gaps.md`](../schema-gaps.md#stand-ins-and-claims)). Who pays the attestation is open
  question 24, as for Inclusion.
- `@seedprotocol/query` has to resolve a live claim when it assembles a record that names a
  stand-in, and list a claimed stand-in's posts under the claiming identity. That is an SDK ask:
  "Request: read claims on stand-in identities". This record can't ship
  before it.
- Caching: a claim changes what every page naming the stand-in prints, and a cached page shows the
  stand-in until its `s-maxage` plus one stale serve (Phase 1). In 0049's target the claim joins the
  render key of every post that names a stand-in.
- `apps/site`: `/claim/{id}`, the 301 from a claimed stand-in's identity route, and the identity page
  listing claimed posts.
- API: the Ask host row (create, cancel, spend on use or Not now), and moving lookup entries when a
  claim lands, through 0185's endpoint.
- `@permapress/imprint`'s `publicationRelationKind` already returns `claim` for a stranger's
  `publication` pointer. One of the two is renamed before this lands, so *claim* means one thing.
- A claim covers every post the stand-in names. A contributor who wrote some of them and not others
  has no partial claim. See open question
  [39](../open-questions.md#39-a-claim-covers-every-post-the-stand-in-names).
