# 0299 — Items is what needs you, then every item the feed sent

- **Status** — Accepted
- **Date** — 2026-11-11
- **Argued in** — no study; click-throughs `prototype/auto-publish-rethink/project/R3Items.dc.html`
  and `R4Items.dc.html` (the Auto-publish redesign, rounds 3–4). R4 is the shape kept.
- **Supersedes** — in the redesigned layout, [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)'s
  *Its own words are unchanged until the tab's own record*; there, the Runs list of
  [0120](./0120-feed-map-chrome-after-wells.md) and [0153](./0153-runs-show-state.md)
- **Extends** — 0298 (the tab), [0184](./0184-a-name-nobody-assigned-holds-its-item.md) and
  [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md) (held items, the queue),
  [0182](./0182-view-page-goes-to-the-live-page.md) (View page),
  [0294](./0294-each-author-name-is-decided-on-its-own.md) (deciding a name),
  [0269](./0269-an-item-that-changes-in-the-feed-publishes-an-update.md) (changes in the feed)

## Context

0298 split the Auto-publish page into Setup and Items and moved Runs onto the Items tab unchanged.
Runs is one list, newest first, in which a held item, a failed upload, a queued item and a published
post are rows of the same weight. An owner who opens the tab to find what is waiting on them reads
the whole list to find it. The list also says nothing about volume: whether the feed sent one item
this week or forty, and how many of them Which items skipped.

The redesign drew Items twice. Round 3 put a per-step funnel over the list and gave held items
cards of their own. Round 4 named that block *Needs you*, added queued items and changes in the
feed to it, and cut the cards to one sentence and one action each.

## Decision

**Items is three blocks: the last seven days by step, *Needs you*, and *All items*.**

### The status line

The tab opens on the pipeline's state and the check verbs: *On · checked {n} min ago · next check
in {n} min*, with **Check now** and **Pause** beside it. Off, it says *Paused.* or what to do first,
as 0142's facts do. Check now keeps its Premium and owner gates (principle 15, 0219).

### The last 7 days

*The last 7 days* and one sentence, *{n} items came in.*, then one cell per step, each a count and a
word:

| step | count |
| --- | --- |
| **Feed** | items that came in |
| **Which items** | skipped |
| **Authors** | held |
| **Publish** | published, and *· {n} updated* once 0269 ships |

Shape the post and Publication have no cell. Neither has a run status of its own, so a *shaped* or
*placed* count would be derived from the steps around it, not observed (principle 3). A step whose
count is zero still draws, with 0. Counts are of items by when they came in, not of attempts: an item
tried twice counts once.

A Run test result isn't an item the feed sent. It isn't counted here and isn't listed below.

### Needs you

*Needs you*, with one fact under it: *Nothing here publishes until you say so.* Then one card per
item waiting on the owner, oldest first. Each card is the stage it stopped at as an eyebrow, the
item's title, one sentence saying why it waits, and one action:

| card | sentence | action |
| --- | --- | --- |
| *Held at Authors*, name not assigned | *“{name}” isn't on the authors list.* Decide who that is, then publish the item. | **Decide who this is** |
| *Held at Authors*, name assigned since | *“{name}” is assigned now.* It was held before you decided, and it waits until you say to publish it. | **Try again** |
| *Queued* | *{n} of {m} in this feed* | **Cancel** |
| *Stopped at Publish* | the failure, then *Nothing was attested, so trying again starts clean.* when that is true | **Try again** |
| *Changed in the feed* | 0269's hold reason, then the diff (0254) | **Publish update** / **Leave it** |

- **Decide who this is** opens Setup on the Authors step with that name open, in 0294's name
  view. When the name is decided, the card becomes the *assigned since* card; it never publishes
  on its own (0248).
- A queued card sits in *Needs you* because the owner can still take it out. Under Cancel:
  *You can close this. It publishes on the server when its turn comes.* Cancelled, the card says
  *Taken out of the queue. It stays held until you try again.* with **Try again**.
- *Changed in the feed* is drawn only once 0269 ships. Until then nothing produces it.
- With nothing waiting, the block is one line: *Nothing needs you.*
- Support sees the cards and acts only where 0219 and 0250 let it; a card support can't act on
  draws without its action.

### All items

*All items*, *Newest first.*, then a table: **Item** (title, and *“{author}” in the feed* under
it), **Outcome**, **Byline**, **Processed**.

- **Outcome** is one word, *Published*, *Held*, *Queued*, *Skipped*, *Publishing* or *Didn't
  publish*, with today's detail under it (*Live on {publication}*, *Held · the name isn't on the
  authors list*, the failure). Once 0269 ships, *Updated {n} times* joins the detail.
- **Byline** is the identities the post was published under; *—* when it wasn't. A stand-in
  says *kept by {publication}* under its name (0251).
- A published row's one action is **View page** (0182). An unpublished one says *Unpublished
  {date}* instead.
- Items in *Needs you* are listed here too, without their action.

### The nav

Outside the page, Auto-publish in the left nav carries the number of *Needs you* cards across the
owner's feeds, ink on `--wash`, never blue. With none, no badge.

## Alternatives

- **Round 3's cards** (R3Items): held items as full cards with the whole Assign form inline.
  Rejected: two held items fill the screen, and 0294 already draws the name view on the Authors step.
- **Keep one list and sort what needs you to the top.** Rejected: an owner can't tell where the
  waiting rows end, and a published row between them reads as one more thing to do.
- **Count every step in the funnel.** Rejected above (principle 3).
- **Leave *Changed in the feed* out of this record until 0269 is built.** Rejected: the card belongs
  to this block, and naming it here lets 0269 draw it without another record.

## Consequences

- **The counts come from the server.** `GET /pipelines/{id}/runs` returns the newest 50 runs, so a
  busy feed's week can't be counted in the client. The runs response gains `counts` for the last
  seven days, by step, from `FeedItemRun.status` and `created_at`, excluding `Tested`.
- **All items needs paging** past those 50, or says *Showing the newest 50.* Paging is an API
  change; the fact is not.
- **`Tested` runs leave the list.** Run test's result is shown beside Run test (Phase 2 of
  "Spec: Auto-publish — test it before it runs"), not as a row.
- **The nav badge needs a count across feeds**, one read per app load, not one per feed.
- `RunsSection` stays for the old layout. The redesigned layout draws Items from the same
  `usePipelineRuns` and the new counts, behind `auto-publish-redesign`.
- *Changed in the feed*, the *updated* count and *Updated {n} times* wait on 0269.
