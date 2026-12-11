# 0132 — A post is in a title when the title attests Inclusion and the author agreed

- **Status** — Accepted; the fact table (Offer and Ask as host rows, the author’s signature inside
  the Inclusion), *A declined offer or a declined ask is not a record*, and the rejected *Offer as an
  attestation by the author* **superseded by [0302](./0302-inclusion-and-staff-are-attestation-pairs.md)** (each side attests its own half)
- **Date** — 2026-09-29
- **Argued in** — study 21 §01–§05, §09 (`permapress-imprint-inclusion.html`); review of its
  click-through (`permapress-imprint-inclusion-consent-app.html`)
- **Supersedes** — — (amends which posts [0054](./0054-publication-page-is-a-live-index.md)’s archive
  lists; [0101](./0101-host-posts-have-a-path.md)’s affiliation test is superseded by
  [0135](./0135-a-post-may-be-in-many-titles.md))

## Context

Seed lets any wallet seal a post whose `publication` relation names any publication uid. The
PermaPress picker hides that; the public host, as 0054 and 0101 are written, would honour it. A
stranger could put a piece under The Ledger’s masthead by pointing at it.

Study 21 closed that hole with Inclusion: the title’s own attestation that a post is in it. Its
click-through then opened the mirror of the same hole. *Add a post* let an owner include any
published piece without asking its author, and the post page prints the title’s masthead
([0095](./0095-public-masthead.md)). A title could make it look as if a writer works for it. The
study’s own reasoning (one party’s claim is not membership) applies in both directions.

## Decision

**A post is in a title only when both have said so: the title by attesting Inclusion, the author by
offering the piece or agreeing to an ask.**

| fact | what it is | who writes it |
| --- | --- | --- |
| Offer | A host row. Not a pointer on the post, not an attestation. Carries the author’s signature over (post seed uid, version uid, publication uid). | the author, via *Offer to a title* / public *Submit* |
| Ask | A host row. The title asks the author to include a published piece. | the owner, via *Ask for a post* |
| Inclusion | An EAS attestation by the publication owner naming (publication uid, post seed uid, version uid) and carrying the author’s signed agreement. | the owner (Accept), or submitted on the owner’s delegated signature when the author agrees to an Ask |

- `Post.publication` is **not** membership. Honest clients treat a post as in a title only when a
  live Inclusion exists, **or** when the same wallet attested both the publication and the post
  and the post’s `publication` relation names it (the owner’s own post; consent is implicit).
- A declined offer or a declined ask is not a record. The host row is deleted.
- The author’s agreement is verifiable from the Inclusion alone. A stranger reading only EAS can
  see both signatures without asking PermaPress.

Verbs: **Offer**, **Withdraw** (author, before an answer); **Accept**, **Decline** (owner, on an
offer); **Ask**, **Cancel** (owner); **Agree**, **Not now** (author, on an ask). Removal and exit are
[0137](./0137-inclusion-verbs-and-runs.md).

## Alternatives

- **Honour the pointer (0054 as written).** Rejected: the pointer is a claim anyone can make.
- **Sanctioned authors may publish into the title.** Rejected in study 21: unsolicited work cannot
  arrive, and every post those names publish looks endorsed.
- **Owner-only Inclusion (study 21 as drawn).** Rejected: *Add a post* claims a writer without
  asking, and the masthead makes the claim public.
- **Offer as an attestation by the author.** Rejected: a declined offer would leave a permanent
  “I asked to belong here” on the author’s record. A signature held by the host costs nothing and
  only becomes public inside an Inclusion.

## Consequences

- The Inclusion schema is a new schema gap: fields, one live Inclusion per (publication, post),
  unfollow-style revoke, and whether the author’s agreement is an EIP-712 signature embedded in
  the data or an EAS delegated attestation. See open question 19.
- The public archive ([0054](./0054-publication-page-is-a-live-index.md)) and per-publication RSS
  select posts by live Inclusion plus the owner’s own pointer, not by the relation alone.
- The probe in [0049](./0049-pull-revalidation.md) still queries EAS only. It now also reads
  Inclusion liveness for `/{pub}/{post}` paths.
- Study 21’s *Add a post* is renamed *Ask for a post*. Review never says “offered” of a piece
  nobody offered.
