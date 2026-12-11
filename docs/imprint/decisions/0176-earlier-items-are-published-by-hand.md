# 0176 — An item already in the feed is published by hand, from the Auto-publish page, with the saved map

- **Status** — Accepted
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (click-through
  [`prototype/permapress-imprint-auto-publish-earlier-items-app.html`](../../../prototype/permapress-imprint-auto-publish-earlier-items-app.html))
- **Supersedes** — —
- **Extends** — [0149](./0149-off-means-missed.md), [0124](./0124-plan-is-a-publish-preview.md),
  [0141](./0141-plan-would-skip-when.md), [0153](./0153-runs-show-state.md),
  [0129](./0129-estimate-is-a-fact-beside-publish.md)
- **Does not edit** — [0141](./0141-plan-would-skip-when.md) (Run test still says *Would skip*)

## Context

0149 made Turn on store every item already in the feed as a baseline that Auto-publish never
runs, and said: *to publish a missed item, the author publishes it by hand.* Nothing let them.
An author who has just set up the map the way they want, and wants last March’s post on the
record too, had one route: Bring-in the post’s URL (0080), which ignores the map they just built,
re-extracts the page and lands in the editor PermaPress says it does not compete on (0089).

The item is right there in the feed, and the map already knows how to turn it into a post. What
was missing was a door that publishes it without turning automation into something that acts on
old items by itself.

## Decision

**The Auto-publish page has a section, *Already in the feed*, after Runs. It lists the feed’s
items that have no run. Each one can be published by hand with the saved map.**

### The list

- Rows are feed items with **no run** that are either in the pipeline’s baseline, or arrived while
  the pipeline is paused. An item that arrived while on and is waiting for the next check is not
  listed: Auto-publish is about to handle it.
- Row: title; meta is `pubDate` · *Arrived while paused* (paused only) · *When would skip* (when
  it fails When) · `item_key` in mono. Right column is **Review**, a quiet outline (principle 13).
- Lead fact, on: *{n} items in the feed have no run. They were there when you turned Auto-publish
  on, so it leaves them alone. Publish any of them by hand with the saved map.* Paused: *{n} items
  in the feed have no run. Auto-publish is paused and won’t publish them. You can publish any of
  them by hand with the saved map.*
- 0138 shape: rows at every size, fold at six with *Show all {n}*, Find past 12.
- Closing fact: *The feed lists its {n} newest items. Anything older isn’t in it: bring a post in
  by its URL.* The link opens Bring-in (0080). Nothing pretends to reach past the feed’s window.
- The section is omitted when the list is empty, and on a pipeline that has never been saved.

### Review and Publish

- **Review opens the plan guest** (0123): *Publish preview*, the would-write count, the two lists;
  Page, HTML and Sample are the other views. It is the Run test guest for that item, plus the
  verb.
- **This guest carries Publish**, the `--press` pill, with the estimate beside it (0129). Publishing
  an item by hand is a snapshot the author is sealing themselves, which is exactly what principle
  45 gives the pill. Turn on is not on this screen, so the one-fill rule holds. *Open as draft*
  lives in More for an author who wants to clean the item up in the editor first.
- Facts under the lists: *Uses the map saved {date}.* · *The byline will say {pubDate}, the item’s
  `pubDate`.* · *Your wallet signs it, like any Publish. Auto-publish keeps running / stays paused.*
- **When does not apply.** When is a rule for Auto-publish, not for a person choosing an item. If
  the item fails When, the summary leads with *When would skip this item ({reason}). Publishing by
  hand doesn’t apply When, so it would write…* and the lists stay. Run test keeps 0141’s *Would
  skip*.
- Publish starts a run in the slot Publish left (0077): Preparing, Uploading, Attesting. Done:
  the seal, *Published*, the uid. No confirm for one item.
- **Several at once.** Rows have an ink checkbox (selection is not a record, so not blue). With a
  selection the section label shows *{n} selected · Clear · Review {n}*. The guest gets an item
  chooser with *{i} of {n}* (0120); the estimate is the sum. *Publish {n}* opens one confirm,
  because several permanent records at once is the case principle 20 keeps a confirm for:
  *Publish {n} items? Each becomes its own permanent record on {publication}, dated from the
  feed.* then the titles, then *About ${x} to publish these.* After confirm the guest closes and
  the runs proceed in Runs.

### Afterwards

- A by-hand publish **writes a run** on the pipeline for that `item_key`, so ingest uniqueness
  `(pipeline, item_key)` holds and Auto-publish can never publish it again. The run is claimed
  before signing; a second tab gets the existing run.
- Runs shows it like any other run (0153), with *by hand* in the meta: *Published · by hand ·
  {uid} · {when}*. The row leaves *Already in the feed* in reverse (0168). Toast: *Published
  “{title}”. It’s in Runs.* with *Open page*, no Undo (0159: it can’t be walked back).
- A failed by-hand run says **Failed** — {reason} with **Review** in the right column, not Try
  again: Try again retries through automation, and this run was the author’s.

### Preconditions

- Publishing by hand uses the **saved** map. With unsaved edits, Review and the checkboxes are
  disabled, described by the commit row’s sentence: *…Publishing by hand uses the saved map, so
  Review waits too.*
- It needs the author’s connected wallet, not the automation grant. It works on or paused.

## Alternatives

- **Turn on with a “include existing items” option.** Refused. 0149: turning something on must
  never take a retroactive publishing action. A checkbox at Turn on is the whole-feed seal 0149
  fixed, behind one click.
- **Remove an item from the baseline so the next poll picks it up.** Refused. It publishes later,
  through automation, with a When the author didn’t check against this item, and makes the
  baseline an editable list.
- **Bring-in by URL only.** Refused as the answer. It ignores the map and lands in the editor;
  it stays the route for posts older than the feed’s window.
- **A per-row Publish button.** Refused. Many `--press` fills on one screen, and a permanent write
  with no preview one mis-click away.
- **List baseline items inside Runs.** Refused, as 0149 refused skipped runs for them: Runs is what
  happened.
- **Apply When to by-hand publishing.** Refused. A person picked the item; the predicate describes
  what automation should do without one.

## Consequences

- API: `GET /api/auto-publish/pipelines/:id/items` reads the feed (30 s timeout, as Turn on) and
  returns items with no run that are in the baseline or arrived while paused, each with
  `arrivedWhilePaused` and `wouldSkip`. `POST …/pipelines/:id/test` takes an `item_key`, not only
  the current sample. `POST …/pipelines/:id/items/:key/claim` writes a `by_hand` run before the
  client publishes; its result is reported back to that run.
- The mapped bag comes from the server test (0118’s preferred path), and the SPA publishes it with
  `@seedprotocol/publish` under the author’s wallet, the same path as manual Publish.
- `runRowState` gains the *by hand* meta and the Review action for failed by-hand runs.
- The *Arrived while paused* label shows only while paused. After the next Turn on those items
  join the baseline and lose the label; deriving it later is still 0149’s open consequence.
- Principle 78.
