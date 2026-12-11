# 0245 — The authors row can split a name before the lookup, and a split item holds only for its unknown parts

- **Status** — Accepted; *assigning it releases the item* **superseded by [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)** (the author is
  asked)
- **Date** — 2026-10-28
- **Argued in** — no study — mockup `prototype/permapress-imprint-feed-map-joint-authors-app.html`
  (steps 6, 11)
- **Supersedes** — —
- **Extends** — [0244](./0244-an-authors-entry-names-a-list-of-identities.md),
  [0184](./0184-a-name-nobody-assigned-holds-its-item.md) (what each choice does to a split item),
  [0185](./0185-assigning-a-name-is-not-a-map-edit.md) (the transform is a map edit),
  [0121](./0121-feed-map-is-property-rows.md) (the authors row's transform)

## Context

[0244](./0244-an-authors-entry-names-a-list-of-identities.md) maps each joint string as a whole. A
twenty-person newsroom has 190 possible pairs. Under Hold (0184) every pairing the feed hasn't
printed before would wait for the author, even when both people are on the list.

## Decision

**The authors row's transform gains a second value, *split, then lookup*, beside *lookup*. It is off
until the author picks it.**

- **What splits.** On ` and ` (any case, with spaces) and `&`. Comma is off by default because feeds
  print *Chen, Mira*; the sentence under the row lets the author turn each separator on or off.
- **A string with its own entry is never split.** The whole-string entry wins, so *Saltline
  Investigations* or a 0244 joint row keeps its list. A split row in the lookup has **Give it its own
  entry**, which turns it into a 0244 row.
- **Each part is looked up on its own row.** The lookup lists the parts as ordinary rows. A split
  string shows as a row whose meta ends *· split* and whose right side prints each part's identity
  (or *“{part}” · not assigned*), joined by *and*. The post's `authors` is the parts' identities in
  the string's order.
- **A partly known item holds only for its unknown parts.** Under Hold the run is **Held** with
  *{part} isn’t on the authors list*; the run names the string it split from; **Assign** asks only
  about the missing part. Assigning it releases the item under every part.
- **Under *publish it as {identity}*,** the fallback stands in for the missing parts only. The known
  people keep their identities.
- **Under *the name only*,** the post names the identities of the parts on the list, and the archive
  prints the feed's whole string.
- **A wrong split is safe under Hold.** Its parts match no entry, so the item waits.
- **Changing the transform is a map edit (0185).** Assigning a part is an entry change and doesn't
  pause Auto-publish.

## Alternatives

- **Always split.** Refused. A desk name with *and* in it (*Smith and Jones Investigations*) would
  be broken up, and the author never chose that.
- **Split on comma by default.** Refused. *Chen, Mira* is one person in many feeds.
- **Hold the whole item when any part is unknown, and ask about every part.** Refused. The known
  people are already decided, and the author would be asked again about them on every new pairing.
- **Name-only for the whole item when any part is unknown.** Refused. It drops identities the author
  already assigned.

## Consequences

- Mapping: the authors edge's transform stores `split` and the separators it uses. Whether the
  split runs in the package or in the host and API is a mapping ask
  ("Asks for `@seedprotocol/mapping` (study 17 / feed map)"); the API already resolves authors itself, so it
  can split there first.
- API: `compose_property_bag` checks the whole string first, then each part. A miss under Hold names
  the part in `held_sentence` and keeps the source string for the run row. Releasing by a part's
  string must find every held item that split to it.
- 0184's three choices each gain a per-part rule, above. The plan guest's *Would hold* names the part.
- Open question [31](../open-questions.md#31-an-item-with-more-than-one-author) keeps repeated
  `dc:creator` elements, which would arrive as parts already split.
