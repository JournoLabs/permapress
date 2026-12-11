# 0183 — The authors lookup lists every name the feed holds, one row per name

- **Status** — Accepted; the one-ref `{ value, ref }` entry **superseded by
  [0244](./0244-an-authors-entry-names-a-list-of-identities.md)** (a list of refs); **New identity
  “{string}”** and **New identity for each** **superseded by
  [0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md)** (stand-ins)
- **Date** — 2026-10-09
- **Argued in** — no study — mockup `prototype/permapress-imprint-feed-map-authors-app.html`
  (steps 1–4, 11)
- **Supersedes** — the “binds the current sample author string” scope of the host `IdentityLookup`
  slot ("Asks for `@seedprotocol/mapping` (study 17 / feed map)", Relation lookup row)
- **Extends** — [0121](./0121-feed-map-is-property-rows.md) (the authors row),
  [0122](./0122-feed-map-publishes-the-title.md) (drafts published at Save; [0150](./0150-test-and-turn-on-wait-for-save.md)),
  [0138](./0138-inclusion-at-scale.md) (list shape at scale)

## Context

`Post.authors` is a list of relations to Identity. The feed prints a string. Mapping 0.7 stores the
bridge on the edge as `lookup.entries`, a `{ value, ref }` table, and the format already holds any
number of names. The host slot only ever showed one row: the author of the chosen sample. Every
other name in the feed had no row, so nobody could assign it.

That gap is silent at ingest. Sync `applyMapping` omits a value with no entry. The post is published
with no identity, and `byline_names` prints the raw string in the archive's `p-author`. A published
version can't change, so an item by the second author on a shared feed gets a byline nobody chose,
for good.

Shared feeds are normal. One to six writers is the common case, and a newsroom can have fifty. The
feed holds only its newest items (about 20), so at setup most of a large masthead isn't in it yet.

## Decision

**The lookup under the `authors` row lists every distinct author string across all items the feed
holds, not just the sample's. Each string is a row: the string, *{n} items · latest {date}*, *is*,
and an identity picker.**

- **Rows.** The string is bold ink. The meta line is `--ink-3`. The picker is a hairline on
  `--field` ([0099](./0099-field-hairline-is-field.md)) showing the circle, the name and its state:
  the seal when published, *Draft* when not. Unassigned reads *Not assigned* in `--ink-3`. No colour
  marks an unassigned row. It is not a warning ([principle 12](../principles.md)).
- **Order.** Waiting on you first: held names (see
  [0184](./0184-a-name-nobody-assigned-holds-its-item.md)), then unassigned, then assigned, in feed
  order within each group. The order is fixed when the page loads. Assigning a name doesn't move its
  row away from the pointer that just assigned it. Names that arrive later are added above the fold
  if waiting, otherwise at the end.
- **Head.** A fact: *{n} names in this feed · {k} not assigned.* (or *· all assigned.*). The counts
  are local and change what the author does (principle 14).
- **Scale ([0138](./0138-inclusion-at-scale.md)).** One shape from one name to a hundred. The list
  folds at 8 with *Show all {n}*. Unassigned rows are always above the fold. *Find a name* appears
  past 12 and matches both the string and the assigned identity's name. The picker gains *Search
  identities* past 6.
- **Picker.** Identities this wallet owns, then **New identity “{string}”** (*Draft*). It omits New
  when an owned identity already has that exact name. *Not assigned* clears an entry. Assigning
  writes one `{ value, ref }` entry. Nothing is published here. Drafts are published at Save, after the 0122 confirm (0150).
- **Several strings, one person.** Any number of strings may point at one identity. Each row the
  identity serves says *Also used for “{other strings}”.*
- **Suggestions, never guesses.** When an unassigned string resembles an owned identity (same name
  ignoring case and accents, or an initial plus the same surname), the row says *Looks like
  {identity}, an identity you own.*, and the name is the control. The picker opens with *Looks like*
  above *Your identities*. The product never assigns a byline by itself.
- **New identity for each ({n}).** An ink pill in the head on the first visit (before the pipeline
  exists), drawn when two or more strings are unassigned. It names a draft for every unassigned
  string **except** strings with a suggestion. Those are left to the author, so a second “Jide
  Okafor” is never minted from “J. Okafor”. The toast says what it did
  ([0159](./0159-a-toast-reports-what-you-just-did.md)). Every draft still appears in the one
  Save confirm (0122, 0150). This doesn't create a bulk-publish product. The confirm's list just
  gets longer.
- **Add a name not in the feed yet.** A quiet control under the list. It opens an inline row,
  *Name, as the feed prints it*, *is*, and the same picker. This is the path for people who will
  write but haven't yet.
- **Matching.** An entry matches an item's string after trimming and NFC normalisation, ignoring
  case. That is what the API's `byline_names` already does. The app's `upsertLookupEntry` and
  `authorsMapReady` match exactly today and must agree with it.

## Alternatives

- **Keep binding only the sample's author, and let the author change samples to bind others.**
  Refused. That leaves unknown names silent, and makes the author page through items to find people.
- **A separate Authors section, or a route.** Refused. The lookup is the authors row's
  transform ([0121](./0121-feed-map-is-property-rows.md)), not a fifth section, and the page is the
  form ([0073](./0073-page-is-the-form.md)).
- **Auto-assign exact name matches.** Refused. Two people can share a name. A suggestion costs one
  click; a wrong byline is permanent.
- **Create identities for every string automatically at Save.** Refused. That would publish
  records the author never looked at (0122 refuses silent publish at Create).
- **Chips instead of rows.** Refused at 20 for the same reasons as staff (0138).

## Consequences

- `IdentityLookup` becomes a list. It takes every distinct value of the authors source across the
  loaded feed's items (the host already has them from Load sample), not `sampleValue`.
- `feedMapLookup.ts` normalises on write and on match (trim, NFC, case-insensitive). The API's
  `byline_names` is the reference.
- `authorsMapReady` no longer gates on the sample's author. See 0184 for what gates Save and Turn on
  now.
- Feed-map Run test resolves the sample's identity through the same table, so the plan guest's byline
  is the identity when assigned and the string otherwise.
- No package change. `lookup.entries` already holds many rows; `renderLookup` stays host-owned.
