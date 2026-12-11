# 0246 — A contributor without an identity gets a stand-in the publication keeps

- **Status** — Accepted
- **Date** — 2026-10-28
- **Argued in** — no study — mockup `prototype/permapress-imprint-stand-in-claim-app.html`
  (steps 1–4)
- **Supersedes** — [0183](./0183-the-authors-lookup-lists-every-name.md)’s **New identity “{string}”**
  picker option, and its **New identity for each ({n})** pill
- **Extends** — [0122](./0122-feed-map-publishes-the-title.md) (drafts published at Save; 0150),
  [0062](./0062-identity-page-is-a-live-index.md) (the identity page),
  [principle 21](../principles.md) (public the moment it is attested)

## Context

A publication on Ghost or Substack prints the names of people who write for it. Most of them have
never heard of PermaPress. 0183's picker offers **New identity “{string}”**, which mints an ordinary
identity from the feed's name, attested by the owner's wallet. On the public page it then looks
exactly like an identity Jane Doe made herself, with nothing to say who made it, and Jane has no way
to take it over.

Requiring every contributor to sign in and make an identity before their posts publish would stop
most shared feeds at setup. Hold (0184) waits for the owner, not for the contributor, so it doesn't
help either.

## Decision

**From a feed name, the picker's new-identity option makes a *stand-in*: an identity the publication
keeps for a contributor until they claim it (0247). It publishes like any other identity, so nothing
waits on the contributor.**

- **Picker.** **New stand-in “{string}”**, with the line *Kept by {publication} until {string} claims
  it with an identity of their own.* The owner's own identities (themselves, a house byline) are
  picked from *Your identities*, not minted from a feed name.
- **The bulk pill** reads **New stand-in for each ({n})** and keeps 0183's rule: it skips strings
  with a suggestion. (Not drawn; it follows the picker.)
- **Record.** A normal Identity seed attested by the owner's wallet, plus one fact: `keptFor`, the
  publication's seed uid. Readers can tell who made it from EAS alone.
- **Save.** The 0122 confirm says what kind of record it is before it is public: *A stand-in: an
  identity {publication} keeps for {name}. It’s public the moment it’s published, and every page that
  shows it says {publication} keeps it.* The row is tagged *Stand-in*. After Save, the lookup row
  says *A stand-in {publication} keeps until {name} claims it. Items by {name} publish under it.*
- **Byline.** The name, and under it *byline kept by {publication}* in `--ink-3`. The circle is the
  stand-in's initials. Nothing says the contributor signed anything.
- **Its page** is a live index like any identity's (0062), with one line under the name: *kept by
  {publication}, not claimed yet.* No bio, portrait or banner: the publication has nothing true to
  put there, so they stay empty. The URL is 0084's, like any identity.
- **Identities list.** Stand-ins are listed under their own heading on the owner's Identities page:
  *Stand-ins are bylines {publication} keeps for contributors until they claim them.* Each row says
  *{n} posts · kept by {publication} since {date}. Not claimed.* and offers **Ask {name} to claim
  it** (0247).

## Alternatives

- **Keep New identity as it is.** Refused. The record passes for the contributor's own, and only a
  revoke-and-republish could ever hand it over.
- **Publish with the name only until the contributor has an identity, then attach it.** Refused for
  the reasons in 0184: a second version of every post, and the posts appear on no identity page in
  the meantime.
- **Revoke the stand-in's author records and republish under the contributor's identity.** Refused.
  Every post would get a new version and a second cost, pins in other titles (0211) would still name
  the old one, and a revoked seed is a 404 (0081), breaking every link to the stand-in's page.
- **A stand-in with no seed, only a host row.** Refused. `Post.authors` names a seed; a host row
  would leave the record pointing at nothing.

## Consequences

- Schema: Identity gains an optional `keptFor` relation to Publication
  ([`schema-gaps.md`](../schema-gaps.md#stand-ins-and-claims)). An identity with `keptFor` is a
  stand-in until a live claim names it.
- `@permapress/reader`: the byline and the identity page read `keptFor` and print the *kept by*
  line. The identity page hides bio, portrait and banner for a stand-in.
- App: the 0183 picker and pill create stand-ins; the Identities page gains the stand-ins section.
- The stand-in name is a working name. See open question
  [40](../open-questions.md#40-what-to-call-a-stand-in).
