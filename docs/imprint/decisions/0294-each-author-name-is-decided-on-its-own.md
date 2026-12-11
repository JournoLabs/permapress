# 0294 — The authors list shows every author as the feed prints it, each pointing to an identity

- **Status** — Proposed
- **Date** — 2026-11-09
- **Argued in** — no study; click-through `prototype/auto-publish-rethink/project/R4Authors.dc.html`
  on `design/auto-publish-rethink` (the Auto-publish redesign, round 4), then
  `prototype/permapress-imprint-auto-publish-authors-app.html` (amended 2026-11-11)
- **Supersedes** — [0183](./0183-the-authors-lookup-lists-every-name.md)'s row anatomy (*the
  string, {n} items · latest {date}, is, and an identity picker* on each list row) and its bulk pill;
  [0244](./0244-an-authors-entry-names-a-list-of-identities.md)'s row (*is · and*, a picker per
  person, **Swap order**, the suggestion and the *Picks wait for Assign* line on the list row);
  [0245](./0245-split-then-lookup.md)'s split row (*a row whose meta ends · split and whose right side
  prints each part*); the place of [0184](./0184-a-name-nobody-assigned-holds-its-item.md)'s sentence
  *under the lookup*
- **Extends** — 0183, 0184, 0185, 0244, 0245, 0246, 0248, 0251

## Context

Owners told us the Auto-publish page was overwhelming. In review of its redesign, the authors section
was the part that didn't work. Joint bylines and split (0244, 0245, `ba3e1db6`) shipped on 0183's row:
every name is a row carrying its own pickers, suggestion, order controls and held state, with the
transform and the 0184 sentence above the list. The redesign's example feed has seven names, which
drew up to three pickers per row, three suggestions and two rules in one column, and nothing said
which of them needed an answer.

Stand-ins (0246) add a third kind of answer to every picker, and 0251 adds a fourth choice to the
sentence, so the column only grows.

The section asks the owner to do two things: see which names the feed prints and which need an
answer, then answer them. The row layout does both at once.

## Decision

**The authors section is one list. Each row is an author as the feed prints it, styled as feed data,
and the identity it points to. The row's menu changes where it points. How that works for several
people, and what happens to an item whose author points nowhere, is shown only where it applies.**

Owners don't think of an author as *decided*. They see the strings the feed sends and need each one
to point to an identity. The list says exactly that, and nothing else needs a view of its own.

### The list

- **Head.** *Authors in the feed*, then *{n} need an identity*, or *Each points to an identity* when
  none do. The Authors step's fact in the steps column says the same, or *{n} authors*.
- **A row** is the value in a code chip (mono, `--wash` fill, `--rule` border), *{n} items* under it
  (*· from “{string}”* for a part of a split string), an arrow in `--line`, and the target. The target
  is one of:
  - **Pointed:** the circle(s) and the byline it prints; *{n} people* under a joint byline, *Draft
    identity* (or *New identity · published when you save* before the first Save) under a draft; the
    seal on one published identity; *{n} held* (an ink chip) when items are still held after **Not
    now** (0248).
  - **Suggested:** the suggestion in `--ink-2`, *Suggested*, *Suggested · looks like this name* or
    *Suggested · {n} people* under it, a **Use** pill and a chevron that opens the menu. Nothing is
    written until **Use**, so principle 79 holds as written.
  - **Nothing:** a dashed *Choose an identity*, with *Holding {n}* when items are held for it.
- **Order.** Rows pointing nowhere first, held ones leading, then the rest in feed order. The order is
  fixed when the list draws, so pointing a row never moves the others (0183). Turning the split on
  or off lists other rows and orders the list again.
- **Below the list:** **Use all {n} suggestions** when more than one row has one, and **Add an
  author**, an inline mono field (*Author, as the feed prints it*).
- **Kept from 0183:** the fold at 8 (every row pointing nowhere is always shown) and *Find an author*
  past 12.

### The menu

- **One person:** *Suggested*, *Your identities*, then **New identity “{value}”** with *For someone
  without one yet. Published when you save.* (*when you choose it* once saved, since 0185's write
  publishes it first in 0242's confirm), and **Point to nobody** when the row points somewhere. A pick
  writes the entry at once.
- **An author that names several people** (it splits on *and* or *&*, or its entry names several)
  opens *This author names {n} people.* and one row per person, *is* then *and*, each with its own
  menu, starting on the entry or on each suggestion. **Done** writes all of them at once, so a joint
  name is never half assigned (0244); it waits until every person has someone.
- Support mode draws the same menu without **New identity**, saying *The owner creates publications
  and identities.* there (0219, 0250).

### The rules, under the list

- **Treat `A and B` as two people**, a switch (0220), drawn only when the feed prints a joint author
  or the split is already on. On sets 0245's split on *and*, *&* and *,*; off clears it. Its line
  says *Each person points to an identity once, whoever they write with* or *An author that names
  several people points to them as a whole*. With it on, a joint string with no entry of its own is
  listed as its parts.
- **When a new author appears in the feed**, a menu with 0184's choices: *Hold the item until it
  points to someone*, *Publish with the name as printed*, and *Publish as {identity}* for each of the
  owner's identities.
- Both stay map edits (0185).

### Unchanged

Matching, `{ value, refs }` entries, the rules for suggestions, held items (0184, 0248), how a new
identity is published (0185, 0242), and support's limits (0224, 0250). Items' **Assign** on a held
run keeps 0184's in-place picker.

## Alternatives

- **A list that edits nothing, a view per name with Assign and Skip for now, and a view per rule.**
  Proposed here first (2026-11-09) and refused on review (2026-11-11). *Needs a decision* and
  *Decided* named a step owners don't think in, the values didn't look like feed data, and answering
  a name took a click into a view that hid the others. The per-person rows it drew survive inside
  the menu of a joint author.
- **The split's separators as chips.** Refused for now: the switch sets all three. A feed whose
  commas are part of a name needs them back, under a record of its own.
- **A suggestion that starts selected.** Refused with the name view: on a list row there is no
  **Assign** to confirm it, so a preselected suggestion would be an assignment. **Use** is one press.
- **A card per choice per person, under a One person | Several people switch.** Drawn first in the
  round 4 click-through. Refused: a two-person name drew six cards, an inline list and a byline box.
- **A wizard through the authors that point nowhere, with no list.** Refused. A returning owner has
  to see and change the rest, and a wizard hides them.
- **The rules in the list head.** They compete with the authors and read as answers to the first one,
  so they sit under the list.

## Consequences

- **App.** `AuthorsSection.tsx` is the list and its menus; behind `authors-one-at-a-time` it replaces
  `IdentityLookup` in the map and draws the Setup step (0298). `IdentityLookup` stays for the page
  without the flag.
- **The bulk pill goes.** 0183's **New identity for each ({n})** isn't drawn. **Use all {n}
  suggestions** covers the common case; a feed of many new authors makes them one menu at a time.
- **Copy.** The map's authors row reads *Point each author to an identity in **Authors***, and the
  step's ⓘ says what the list and the rule are for.
- **Stand-ins (0246)** arrive as a *Stand-ins* group and **New stand-in “{value}”** in the menu, not
  as another control on the row.
- **The row controls go.** 0244's **Swap order** and **Move first** aren't drawn; a wrong order is
  fixed in the joint menu by choosing again.
- **Not yet built:** hovering a row doesn't yet show one of its items in the preview or light the
  byline, and the preview doesn't yet print an unpointed author as the raw value with what the rule
  will do to it. The click-through draws both.
- **On acceptance,** 0183, 0184, 0244 and 0245 name the clauses this supersedes in their status lines.

## Amended while Proposed (2026-11-10)

The list loses its head fact, the name view's foot loses *Doesn't pause Auto-publish*, and the two
rule views lose their intro and per-choice explanations and *This is part of the map, so it's kept
when you save*. The intro and the explanations sit behind an ⓘ beside the view's heading, a
click-to-open popover as in [0297](./0297-sign-in-names-seed.md). The choice descriptions for *A
name nobody has decided* are 0184's facts and stay on the choices.

## Amended while Proposed (2026-11-11)

Rewritten around pointing rather than deciding: one list of values in code chips, each with its
identity and a menu on the row, suggestions confirmed with **Use**, joint authors answered inside
the menu, and the two rule views replaced by a switch and a menu under the list. The 2026-11-10
amendment's ⓘ popovers on the rule views went with those views. The previous design is the first
alternative.
