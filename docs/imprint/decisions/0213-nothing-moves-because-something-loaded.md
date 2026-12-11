# 0213 — Nothing moves because something finished loading. A slot whose size is known is drawn before its content; content whose size isn't waits behind a status line

- **Status** — Accepted
- **Date** — 2026-10-17
- **Argued in** — no study — decided in review (on Portfolio edit, the line under the name
  disappeared while publish state loaded, and the name dropped to fill the space)
- **Supersedes** — —
- **Extends** — [0164](./0164-loading-never-replaces-content.md) (from lists to every page);
  [0182](./0182-view-page-goes-to-the-live-page.md) and
  [0188](./0188-manage-pages-offer-preview.md) (the head fact);
  [0076](./0076-publish-is-the-only-commit.md) (the Publish slot)

## Context

0164 stopped lists from moving while they load and said detail and edit pages didn't follow the rule
yet. An audit of the app found the same fault on the edit pages, in the chrome and on the public post
page, from five causes:

1. **A check that hasn't finished reads as an answer.** `useCanPublishItem` is false until its check
   finishes, and it goes false again whenever it re-checks. Post, Publication, Portfolio and Identity all
   printed *Only the item owner can publish.* on load, and on Publication and Portfolio that also
   mounted the notices block. `patchBlockedByNoPending` is false while the diff loads, so on a published
   item with no edits Publish appeared, then went.
2. **Components draw nothing while they load.** `LiveFact` returned `null` while publish state was
   unresolved, and before the item loaded it printed *Not published* for items that were published.
3. **Heads centred the name against the mark.** Portfolio and Publication used `sm:items-center` and
   `self-center`, so any change in the height of the text column moved the name and the actions.
4. **Slots mounted above the content.** The notices block (*Last attested …*, *No edited changes on
   the head row …*) arrived with the diff and pushed the form or the section below it.
5. **Right-anchored clusters changed width.** The estimate, Publish and Details arrived separately,
   each sliding the controls to their left.

Post edit and Identity also replaced the whole page with *Loading…* until the item arrived.

## Decision

**Nothing on a page moves because something finished loading.** A page moves for what the author did,
or for a record arriving while they watch it ([0166](./0166-rows-make-room-then-fade-in.md)).

**A slot whose size is known is drawn from the first render, empty until its content arrives.**

- **The head is drawn before the item loads**: the mark, the name in `--ink-3`, the fact slot and the
  actions. Only the body waits for the item. Post edit and Identity no longer replace the page with
  *Loading…*.
- **The head fact holds one line** (12.5px at 1.55 line height) under the name from first render. It
  stays empty until the item and its publish state have loaded, so it never prints *Not published*
  for a page it hasn't checked.
- **Publish holds its place while the answer is knowable.** An item with no published version shows
  Publish once its owner is known; while ownership is being checked, Publish is drawn disabled in its
  slot. This is a hold for the length of a local check, not the message 0076 refuses. A published
  item's Publish depends on whether it has edits, so it isn't drawn until the diff has loaded, and then
  appears once. Publish never appears and then goes.
- **The estimate holds its box** beside Publish while it is being worked out. If it then has nothing
  to show, the box closes once.
- **Details is drawn disabled** until the item it opens has loaded.

**A check that hasn't finished is not an answer.**

- Ownership has three states: checking, yes, no. Pages read it from `useIsItemOwned`, which is `null`
  until its first answer and keeps its answer while it re-checks. `useCanPublishItem` is not used to
  decide what to draw.
- A refusal (*Only the item owner can publish.*) shows only once a check has said no.

**Heads align to the top.** The name sits at the top of its column, level with the top of the mark,
and the actions align to the top of the head. A line added under the name grows the head downward; it
never moves the name.

**The head prints one fact.** 0182's sentence is the head's status. The notices under it are for
publish errors and the owner refusal. *Last attested {date, time}* and *No edited changes on the head
row …* are removed from every head: the fact already prints the published date, and an absent Publish
beside *Published {date} · {address}* already says there is nothing to publish (principle 13).

**Content whose size isn't known waits behind a status line**: 0164's `ListStatus` on lists, and the
same line on any page that adds sections as it loads. Skeletons are still refused, for 0164's reason.

**What may still move:**

- A publish error, after the author presses Publish.
- The owner refusal, once, when a check says no.
- The fact going from one line to two when its state changes at narrow widths. The slot holds one
  line; the longer sentences (*Published {date}. Edited since; …*) wrap when the column is narrow.

## Alternatives

- **Skeleton blocks in the head.** Refused. Every size in the head is known, so an empty reserved slot
  does the same work without drawing a shape that isn't content.
- **Hold Publish for published items too.** Refused. A published item with no edits shows no Publish,
  which is the usual state on a manage page, so the held pill would be drawn and then removed on most
  visits.
- **Hold two lines for the fact.** Not taken. It leaves a blank line under the one-line facts, which
  are the common case. Revisit if the wrap at narrow widths shows up in review.
- **Keep the notices and reserve their height.** Refused. Whether they show depends on the diff, so
  their height isn't known in advance, and what they said is already in the fact.
- **Fix `useCanPublishItem` in the SDK.** Not needed for this. `useIsItemOwned` already answers the
  same question in three states; the SDK hook can stay as it is for callers that only need a yes.

## Consequences

- `useCanPublishItem` is replaced by `useIsItemOwned` on `PostEditPage`, `PublicationEditPage`,
  `PortfolioEditPage` and `IdentityPage`.
- `LiveFact` takes `settled` and always draws its one-line slot.
- `PublishHeadActions` takes `publishPending` (draw Publish disabled in its slot) and
  `detailsDisabled`, and holds the estimate box while the estimate is pending.
- `PublicationEditHeader` and `PortfolioEditHeader` align to the top, and take `published` from the
  page rather than reading their own pending diff, so the seal and the fact resolve together.
  `IdentityHeader` keeps the name and seal on one line, and takes the notices under the fact instead
  of above the actions.
- **Found while auditing, each its own change:**
  - **Portfolio manage** decides *empty*, the tab bar and the name ideas from loaded items, not from
    the ids it already holds, so Add work opens and collapses and the tabs arrive late. Clip images
    have no sized box while `SeedImage` resolves.
  - **Lists.** Publication, Portfolio and Identity rows draw nothing until their own `useItem`
    resolves. Posts avoids this by passing the list's item down. The empty state leaves and returns on
    every sync. `PageHeader` actions mount once rows exist. `Row.State` changes width, and the row's
    meta line wraps.
  - **Chrome.** The wallet pill changes width three times after the loading screen. The breadcrumb
    for an item shows a raw uid before its name, and the crumb row can wrap inside the 56px bar.
    *View attestation on EAS* arrives in an open menu above *Move to trash*. The Auto-publish nav item
    goes and returns on each billing refresh.
  - **Pages with no status line**: Trash (which prints *Trash is empty* before it has read), the feed
    map's edit route, Activity detail, the Settings wallet panel and Post import.
  - **Public post page.** The feature image has no dimensions, so the article moves when it loads.
