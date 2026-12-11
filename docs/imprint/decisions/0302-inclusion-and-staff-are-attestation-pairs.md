# 0302 — Inclusion and Staff are pairs of attestations, one by each side

- **Status** — Accepted
- **Date** — 2026-11-22
- **Argued in** — no study — decided in review (open question 19, direction agreed 2026-09-30);
  design "Design: Inclusion and Staff as attestation pairs"
- **Supersedes** — [0132](./0132-inclusion-needs-both-sides.md)’s fact table (Offer and Ask as host
  rows, Inclusion as one owner attestation carrying the author’s signature), *A declined offer or a
  declined ask is not a record*, and its rejected alternative *Offer as an attestation by the
  author*; [0133](./0133-staff-is-asked.md)’s *Agreement is a signature the Publish carries*;
  [0211](./0211-a-pin-is-a-version-and-a-time.md)’s pin time for an Inclusion;
  [0137](./0137-inclusion-verbs-and-runs.md)’s *Decline, Withdraw, Cancel, Not now touch host rows
  only* (Withdraw and Cancel are now revocations)
- **Extends** — [0134](./0134-inclusion-pins-a-version.md), [0137](./0137-inclusion-verbs-and-runs.md),
  [0293](./0293-a-claim-answers-an-ask-attestation.md)

## Context

0132 put a post in a title when the owner attested Inclusion carrying the author’s signed agreement,
with offers and asks kept as host rows. 0133 did the same for a name in a masthead. Neither record
said how the signature travels (open question 19), and 0293 has since shown, for claims, that EAS
can’t carry it:

- A delegated attestation signs the attestation’s data. An author who agrees to an ask, or a
  person who agrees to be named, signs before the other side has attested, so what they sign and
  what the owner attests have to be kept in step by hand.
- Only an attestation’s attester can revoke it. An Inclusion the owner attested can’t be ended by
  the author, which is why *Leave {title}* had no record (open question 21).

Every reader would also have to check a signature, and a post made by an Auto-publish managed
account is a smart account, whose signatures are ERC-1271 and need a chain read.

## Decision

**Each side attests its own half. A pair whose halves are by the right attesters and not revoked is
Inclusion, or Staff. Either side ends it by revoking its own half.**

| schema | half | attested by | fields | refUID |
| --- | --- | --- | --- | --- |
| Inclusion | author | the post seed’s attester | `bytes32 publication`, `bytes32 post`, `bytes32 version` = zero | the owner half it answers, or zero |
| Inclusion | owner | the publication seed’s attester | `bytes32 publication`, `bytes32 post`, `bytes32 version` | the author half it answers or updates, or zero |
| Staff | person | the identity seed’s attester | `bytes32 publication`, `bytes32 identity` | the owner half it answers; never zero |
| Staff | owner | the publication seed’s attester | `bytes32 publication`, `bytes32 identity` | the person half it answers, or zero |

Both halves of a relation use one schema; the attester says which half a record is. Each schema is
registered with the zero resolver and revocable, and found by the UID of its definition, as Seed’s
ADR 0035 has every read do. For Inclusion, whoever attests first has made an offer (author) or an
ask (owner). Staff is only asked ([0133](./0133-staff-is-asked.md)): a person half always answers an
owner half.

**The author’s half names no version.** The author agrees to be in the title; the owner pins the
text they read. An author who patches the post between offering and the owner’s Accept does not
offer again.

**Newest** means latest `timeCreated`, then the greater uid when two share a second. Two halves are
**linked** when one’s `refUID` is the other’s uid.

**An Inclusion of post S in publication P is live when**, with A the newest author half (by S’s
attester, naming P and S) and O the newest owner half (by P’s attester, naming P and S), each taken
whether revoked or not:

1. neither A nor O is revoked;
2. A and O are linked;
3. no owner half linked to A is revoked;
4. O’s `version` is a version of S.

The pin is O’s `version` and its `timeCreated` ([0211](./0211-a-pin-is-a-version-and-a-time.md)).
**Accept this version** ([0134](./0134-inclusion-pins-a-version.md)) attests a new owner half that
references A. It supersedes the old half without revoking it.

Rule 1 means only the newest half on each side counts, so an older half can’t be answered to revive
an Inclusion: once the owner removes, an author half referencing an older owner half pairs with
nothing. Rule 3 means a Remove spends the author’s agreement: to include the post again, the owner
asks again and the author agrees again. If O fails rule 4, the Inclusion has ended; an older pin
does not take over.

**Staff for identity I in publication P is live when**, with O the newest owner half (by P’s
attester, naming P and I) and H the newest person half (by I’s attester, naming P and I), neither is
revoked and H references O. The name prints when Staff is live **and** P’s published version lists
I in `staff`. Head order and *printed at the owner’s next Publish* stay as 0133 has them.

**A stand-in has no Staff.** An identity with `keptFor` set
([0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md)) is attested by the owner, so
the owner would be answering their own ask. A stand-in is not printed in a head until it is
claimed ([0293](./0293-a-claim-answers-an-ask-attestation.md)), and then the claiming identity is
asked like anyone else.

**Ending a pair.** **Remove** (owner) revokes the newest owner half. **Leave {title}** (author)
revokes the newest author half. **Leave the masthead** (person) revokes the newest person half. Each
is a run behind 0137’s four-second Undo window.

**The owner’s own posts and identity need no pair.** 0132’s rule stands: the same wallet attested
the publication and the post, and the post’s `publication` relation names it. An own identity is one
the publication’s attester attested that is not a stand-in.

**Managed accounts.** A post made by Auto-publish is attested by the owner’s managed account, so
that account is the post’s attester and attests the author half. PermaPress attests halves for a
managed account from the owner’s wallet acting for the account, never from an Auto-publish session
key. How the same-attester rule treats a publication and a post
attested by two accounts of one owner is [0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)’s
open point and is not settled here.

**Verbs.** **Offer** and **Ask** attest a first half; **Accept** and **Agree** attest the second.
**Withdraw** (author) and **Cancel** (owner) revoke an unanswered first half, as runs behind the
same Undo window as Remove and Leave. **Decline** and
**Not now** record nothing: the first half stays until its attester revokes it, and the host notes
the answer, as 0293 does for *Not now*. 0137’s answered set stays a host row.

**Unanswered halves are public.** Anyone reading EAS can see that an author offered a piece to a
title, or that a title asked for one or asked to print a name, including offers nobody accepted.
Accepted for now; revisit if authors ask for something else.

## Alternatives

- **One owner attestation carrying the other side’s signature (0132, 0133).** Refused for 0293’s
  reasons: the other side can’t revoke it, every reader checks a signature, and a managed account’s
  signature is ERC-1271.
- **Ask and Answer schemas per direction, as 0293 has for claims.** Inclusion Ask, Inclusion Offer,
  Accept, Staff Ask and Staff Agree: five schemas and the same pair rules written for each. Refused
  for the count. Claims need their own Ask because the contributor has no wallet PermaPress knows
  when the owner asks; here both attesters are known from the seeds.
- **One generic Ask and Answer for claims, Inclusion and Staff**, with a kind field. Refused: claims
  carry a link key the others don’t, every reader would branch on the kind, and claims would wait on
  this record.
- **The author’s half names a version too** (question 19 as worded). Refused: an author who fixed a
  typo after offering would have to offer again, and the owner’s half already says what they read.
- **Accept this version revokes the old owner half.** Refused: a second transaction for every update,
  and a moment between the two where the Inclusion has ended.

## Consequences

- **Offer, Ask, Withdraw and Cancel become runs** (Preparing → Attesting) and cost an attestation,
  where 0132 and 0137 had them as free host rows. 0137’s runs gain these four.
- **A declined offer stays on EAS** as an unanswered author half until the author withdraws it.
  Lists of what waits on the owner leave out halves in 0137’s answered set.
- **The record panel** links both halves of a live pair where 0252 links *the Inclusion
  attestation*.
- **Who pays** stays open question 24, which now covers Inclusion and Staff halves as well as 0293’s
  Ask and Claim. Revoking a half is part of its *leaving is always free*.
- **Host rows that remain:** answered (post, title) pairs (0137), *not now* notes, and the *taking
  submissions* flag. No offer or ask is a host row.
- **Reads** are a Seed ask:
  "Request: Inclusion and Staff schemas, and reads for their pairs", sent with
  "Request: read claims on stand-in identities". Until Query reads pairs, the host
  keeps the same-attester rule and ignores a stranger’s `publication` pointer, as it does now.
- **The public head prints unagreed staff today.** `publicationPeople` in
  `packages/imprint/src/listings.ts` prints every identity in `publication.data.staff` (and `admins`), which 0133
  already forbids. It stays until Staff pairs can be read; the Staff build changes it.
- Open questions 19 and 21 close.
