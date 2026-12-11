# 0244 — An authors entry names an ordered list of identities

- **Status** — Accepted; **Release** **superseded by [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)** (the author is asked)
- **Date** — 2026-10-28
- **Argued in** — no study — mockup `prototype/permapress-imprint-feed-map-joint-authors-app.html`
  (steps 1–5, 7–10)
- **Supersedes** — [0183](./0183-the-authors-lookup-lists-every-name.md)’s one-identity
  `{ value, ref }` entry; [0185](./0185-assigning-a-name-is-not-a-map-edit.md)’s *written when the
  author picks* for rows that hold items
- **Extends** — [0183](./0183-the-authors-lookup-lists-every-name.md),
  [0184](./0184-a-name-nobody-assigned-holds-its-item.md), open question
  [31](../open-questions.md#31-an-item-with-more-than-one-author)

## Context

Some feeds print one string for a joint byline: *Mira Chen and Tomás Reyes*. Under 0183 that string
is one lookup row, and the row names one identity. The post is published crediting one of its two
authors, and a published version can't change. `Post.authors` is already a list; only the lookup
entry was too narrow.

The same people turn up in another order (*Tomás Reyes and Mira Chen*), and some joint bylines don't
look like a list at all (*Saltline Investigations* may be three reporters).

## Decision

**A lookup entry maps one string to an ordered list of identities: `{ value, refs: [...] }`. The
list is the post's `authors`, in that order.**

- **Row.** The middle column reads *is · and*. Each person is a picker of their own, using 0183's
  picker. Under a row with two or more, the byline prints as the post will:
  *Mira Chen and Tomás Reyes*, or *A, B and C*.
- **Order.** The list starts in the order the string names the people, so the feed's lead author is
  the record's lead author. **Swap order** sits under a pair; each picker has **Move first** and
  **Remove from this name**.
- **Adding a person by hand.** The picker has **And another person…**, which opens a second picker
  below. On a row that already names two or more, or that holds items, the row shows *and another
  person* as a quiet control under the last picker.
- **Matching stays exact (0183).** *Tomás Reyes and Mira Chen* is a different string, so it is a
  different row with its own list.
- **Suggestions.** 0183's *Looks like* extends to strings that read as several people (split on
  *and* and *&* for the suggestion only). Nothing is assigned until the author clicks:
  - every part is an owned identity: *Looks like 2 people you own: **Mira Chen** and **Tomás
    Reyes**.* Action **Assign both** (**Assign all {n}** above two);
  - another row already names the same people: *The same people as “{other string}”, in this name’s
    order.* Action **Assign {byline}**, in this string's order;
  - some parts are owned and some aren't: the suggestion names each and says which is new. The
    action makes a draft for each new person and assigns the owned ones (*J. Okafor* → Jide Okafor
    by 0183's initial rule). Drafts are published at Save in the one 0122 confirm (0150), listed once
    however many rows use them.
- **Also used for.** 0183's *Also used for* reads *Also in “{string}”, “{string}” and {n} more* when
  an identity appears in joint rows.
- **Held rows stage their picks.** On a row that holds items (0184), picks are not written until the
  author presses **Assign**. Otherwise picking the first person would release the item with half its
  byline. When the string reads as several people and the row has no suggestion, the row says
  *Picks wait for **Assign**, so a name with several people isn’t released after the first.* Every
  other row still writes at once (0185).
- **Release.** Unchanged from 0184. If any person in the list is a new identity, 0184's identity
  confirm publishes each new one first, then the held item under the whole list.

## Alternatives

- **Keep one identity per entry and require a joint identity (a "desk").** Refused. It credits a
  record nobody wrote and keeps the people off their own identity pages.
- **Match a string to any reordering of an entry.** Refused. Matching stays exact (0183), and the
  order is information: the reorder suggestion is one click and keeps the string's own lead author.
- **Sort the list (alphabetically, or by who joined first).** Refused. The feed already says who
  leads.
- **Write each pick at once on held rows, as 0185 says.** Refused for held rows only. It releases a
  joint item with a partial byline, permanently.

## Consequences

- Mapping: `lookup.entries` rows become `{ value, refs: string[] }`. A stored `{ value, ref }` reads as
  `refs: [ref]`. The package's `lookupRefFromEntries` returns one ref, so the format is a mapping ask
  ("Asks for `@seedprotocol/mapping` (study 17 / feed map)"). The API resolves authors itself and overwrites
  `authors` after the sidecar's apply, so ingest needn't wait for it.
- API: `compose_property_bag` writes every ref in order. `byline_names` stays the string the archive
  prints.
- App: `feedMapLookup.ts` (`upsertLookupEntry`, the draft-uid swap, the stored-row parser) takes a
  list and keeps one normalised `value` per row. `IdentityLookup` rows render several pickers.
- 0185's entry endpoint takes a list and writes it as one change, so a staged held row commits in one
  write and one release.
- Repeated `dc:creator` elements are not covered here; see open question 31.
