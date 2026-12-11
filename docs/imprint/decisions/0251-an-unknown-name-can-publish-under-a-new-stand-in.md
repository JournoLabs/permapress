# 0251 — A name nobody assigned can publish under a new stand-in

- **Status** — Accepted; *One confirm signs both sides* **superseded by
  [0293](./0293-a-claim-answers-an-ask-attestation.md)** (one confirm attests the Claim)
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review
- **Supersedes** — [0184](./0184-a-name-nobody-assigned-holds-its-item.md)'s refusal
  *Create and publish an identity for an unknown name automatically*, for this choice only; and
  [0247](./0247-a-stand-in-is-claimed-by-ask-and-agree.md)'s Ask for a claim whose identity the
  owner's wallet attested
- **Extends** — [0184](./0184-a-name-nobody-assigned-holds-its-item.md) (the sentence under the
  lookup), [0245](./0245-split-then-lookup.md) (split names),
  [0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md) (stand-ins),
  [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md) (the publish queue)

## Context

The 0184 sentence gives a name with no entry three outcomes. Hold keeps a shared feed waiting on the
owner, and [open question 30](../open-questions.md#30-reaching-an-author-about-a-held-item) records
that a daily writer can wait days. *Publish it as* puts every unknown writer on one identity for
good. *Name only* puts the post on no identity page. None of them lets the owner publish now and
sort out the byline later, because a published version can't change.

Stand-ins (0246) make that possible, since a claim moves a stand-in's posts without republishing them
(0247). But 0246 only makes a stand-in when the owner picks one, and the names that matter most are
the ones that aren't in the feed yet.

The Publication can't stand in itself: `Post.authors` is a relation to Identity. One shared stand-in
per publication doesn't work either. A claim covers every post the stand-in names, so two writers
behind one stand-in could never be separated.

## Decision

**The 0184 sentence gains a fourth choice. The first item by an unknown name publishes a stand-in for
that name, then the item under it. One stand-in per name. Hold stays the default.**

> When an author isn’t on this list, **[publish it under a new stand-in ▾]**.

| Choice | Effect | Fact under the sentence |
| --- | --- | --- |
| **publish it under a new stand-in** | A new stand-in (0246) is published for the name, its lookup entry is written, and `authors` names it | *{publication} publishes a public stand-in for each new name, with nobody checking it first, and keeps it until that person claims it. Their posts move to them when they do, and nothing is republished.* |

- **Value.** `unassignedAuthor: "as_stand_in"`. Like the others it lives on the pipeline, beside When,
  and not in the mapping document.
- **Record.** A stand-in as 0246 defines it: the feed's string as its name and `keptFor` the
  pipeline's publication. The byline, page and Identities row are 0246's, so a reader can't tell an
  automatic stand-in from one the owner made. The automation grant attests it, as it does the post.
- **When.** At the run's turn on the 0248 queue, not when the item is mapped. The run checks the
  lookup again first, so two items by one new name mint one stand-in: the second finds the entry the
  first wrote.
- **Entry.** The mint writes `{ value, refs: [stand-in uid] }` through 0185's path, so Auto-publish
  keeps running. It is an ordinary entry and the owner can change it. That changes later items only.
- **Split names (0245).** One stand-in per part with no entry, in that part's place. The other parts
  keep their entries.
- **A name that looks like someone holds instead.** The product never assigns a byline by itself, and
  a second *Jide Okafor* must not be minted from *J. Okafor* (0183). A name matching 0183's
  *Looks like* rule against any string or stand-in on the lookup is Held, and the row says *{name}
  looks like {other name}. Say who wrote it.* The check reads lookup strings only: the API has no list
  of the owner's identities, so an owned identity that is on no row isn't seen.
- **A limit.** Five stand-ins per pipeline per day. The next new name that day is Held: *{name} is the
  sixth new name today.* A feed that prints a different string on every item would otherwise mint a
  public record per item.
- **Runs.** A published run's detail reads *by {name}, a new stand-in*. The nav gains no count, since
  nothing is waiting on the owner. The plan guest says *Would publish a new stand-in: {name}.*
- **Failure.** A failed mint fails the run with Try again (0153). If the mint worked and the post
  didn't, Try again finds the entry and mints nothing.
- **Held runs.** Moving the sentence to this choice releases nothing (0248). A held name's Try again
  mints its stand-in.

**The owner's own identity needs no Ask.** When a stand-in's real author is an identity the owner's
wallet attested, the stand-in's row offers **That's {identity}**. One confirm signs both sides of the
claim. Everything after it is 0247's *After the claim*, and **End the claim** works the same. 0247
refuses reassigning without asking because the posts land on someone else's page, and here there is
no one else.

## Alternatives

- **The Publication as the author.** Refused. `Post.authors` relates to Identity, and widening it
  breaks every reader of the list. It would also need a second Identity-shaped page for a Publication
  and would print no writer's name.
- **One stand-in per publication.** Refused. A claim can't separate its writers (open question
  [39](../open-questions.md#39-a-claim-covers-every-post-the-stand-in-names)), so *until it's mapped*
  would never come. It is also what *publish it as* a house identity already does.
- **Make it the default.** Refused. It publishes records nobody looked at, so an owner has to choose
  it. Hold's reason from 0184 still stands: a wait costs only time.
- **Mint at map time.** Refused. Two runs in one poll would each mint, and a run cancelled from the
  queue (0248) would leave a stand-in with no post.
- **Ask the owner before each mint.** Refused. That is Hold.

## Consequences

- API: `as_stand_in` joins `UNASSIGNED_CHOICES`, and `parse_unassigned_author` needs no ref for it.
  `resolve_item_author` and `_resolve_split` can't return refs for it at map time, so a resolution
  carries the names to mint and `publish_run` finishes `authors` in the property bag at the run's
  turn. A new table counts mints per pipeline per day.
- `services/feed-publish`: `publishPropertyBag` creates only `Post` today. It also publishes an
  Identity and returns its uid. Its `seedSchema.json` carries `keptFor`.
- Schemas: a session key can't register EAS schemas
  ("Change request: register a model's EAS schemas without an item, so the owner can do it before automation publishes").
  Turn on registers Identity's with the owner's wallet as well as Post's, once that work lands. A feed
  already on when this ships gets the typed 409 and has to Pause and Turn on again.
- Attester: 0246 says the owner's wallet attests a stand-in; an automatic one is attested by the
  managed account. *Kept by* has to trust the two alike, or a stranger could attest `keptFor` naming
  any publication. Not yet checked against how 0132's same-wallet rule treats Auto-publish posts.
- Claims: 0247's Claim schema has to allow one wallet in both roles.
- App: `MODE_LABEL`, `unassignedAuthorFact` and the Save confirm's sentence (0122) gain the choice,
  and `RunsSection` gains the detail and the two new held reasons. `support.py` already lists the
  pipeline's unassigned fields, so support can pick this choice wherever it can edit the sentence.
- Order: 0246 ships first. The API and sidecar work can land before claims, which wait on
  "Request: read claims on stand-in identities", but the choice isn't drawn until
  claims ship, because the fact promises them.
- Costs: every new name is a public record on a public chain, and a revoked stand-in is a 404 (0081).
  A misspelt name, or a string that isn't a person (*Admin*, *Staff*), stays as a stand-in, and
  entries pointing several strings at one identity (0183) only fix later items. Merging stand-ins is
  not designed. Who wrote what under one string is still open question 39.
- The limit's value is a first guess, not measured.
