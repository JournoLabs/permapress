# 0298 — An Auto-publish page is its steps, one step's settings, and the post it makes

- **Status** — Accepted
- **Date** — 2026-11-10
- **Argued in** — no study; click-throughs `prototype/auto-publish-rethink/project/R2Setup.dc.html`,
  `R2Activity.dc.html` and `R4Authors.dc.html` (the Auto-publish redesign, rounds 2–4)
- **Supersedes** — [0139](./0139-feed-map-is-a-sequence.md)'s *sections stay open once unlocked* and
  its one-page layout; [0120](./0120-feed-map-chrome-after-wells.md)'s Runs section under the map;
  the place of [0118](./0118-save-test-turn-on.md)'s commit row; for this page,
  [0109](./0109-feed-map-is-a-paper-tool.md)'s single paper surface; for this layout, [0142](./0142-call-it-what-it-does.md)'s page
  description and the map's label and intro
- **Extends** — 0139 (the order of the steps), 0118 (the verbs), 0294 (authors), 0291 (the flag)

## Context

Owners told us the Auto-publish page was overwhelming. Every section stays open once it unlocks
(0139), so by the time an owner reaches the map, the feed, When and the publication are still on
screen above it, and Runs is below. Nothing on the page shows what the settings make: the post.

The redesign tried four directions and kept one: steps down the left, the current step's settings in
the middle, and the post as it would publish on the right.

## Decision

**The page has two tabs, Setup and Items. Setup is three panels: the steps, one step's settings,
and the post the current settings make from a feed item.**

### Setup

- **Steps** (left, on `--wash`). *Feed*, *Which items*, *Shape the post*, *Authors*,
  *Publication*, *Publish*, each with a one-line summary of its setting. 0139's order and its gates
  stand: a step that can't work yet is drawn in its place, dimmed, and isn't a button.
  The step holding items for the author shows a count chip.
- **Settings** (middle, paper). Only the current step's section, as today's section draws it. The
  authors row in the map points to the Authors step, where 0294's list and name views are drawn.
- **The post** (right, on a gridded board). The post as the current map composes it from one feed
  item, with the publication's masthead, set as the public page sets it: `PostArticle` with the
  head from the mapped title, summary, feature and byline, and the body without its leading head
  (`postArticleFields`). So the title shows whichever transform the html row uses. Arrows
  move through the feed's items. It updates as the map changes. Its heading is *Preview*, with an ⓘ that says
  the post isn't published, and *Item {n} of {m}* beside the arrows.
- **Hover links the post and the map.** Pointing at a part of the post (the headline, the dek, the
  byline, the feature image, the body, the masthead) lays `--rule` under it and under the map row
  that fills it, with no outline, fading in over 180 ms. Pointing at a row does the reverse. When the step that sets that part isn't open, its entry in Steps is outlined
  instead: byline names are *Authors*, the masthead is *Publication*, the rest are *Shape the post*.
  Clicking a part opens that step and scrolls its row into view. Never blue (principle 1). The
  parts aren't buttons; Steps is the keyboard path. Links in the post don't navigate.
- **The head is the title alone.** 0142's description (*New items become posts in {publication}.
  Nothing publishes until you turn it on.*) isn't drawn: the Publication step names the title, and
  the verbs' facts say what is on. Support's *Changed by PermaPress support* stays when it applies.
- **Shape the post is the map alone.** The step names the section, so the map has no label or
  intro paragraph. Its toolbar has one button, **Auto-map**; the row filter (*Mapped + required*,
  *All {n} properties*) is a text toggle, the chosen view in ink and underlined. Its dropdowns are
  the app's own menu, not the system's: closed, a source names its field alone (*title*,
  *enclosure[0]*), since the row prints the sample under it; open, each field has its sample on a
  quieter line, with a search field past eight. Rows keep fixed columns (property, source,
  transform, remove). They have no Preview, and nothing previews under the map: the sample load
  already resolves each extract and file row, and the post beside the map shows the result. The
  page without the flag keeps both, since it has no post.
- **The verbs** move from under the map to the page head: 0118's **Save**, **Run test**,
  **Turn on** / **Pause**, with **Turn on** the page's one `--press`. Their facts sit beside them.
- **Panels are layered:** steps on `--wash`, settings on paper, the post on a board of `--rule`
  lines over `--wash`, with hairlines between. This is the one exception to the paper surface, and
  it is for this page.
- **Explanations sit behind an ⓘ, and say what to do.** Each step's heading has an ⓘ beside it;
  click opens what to do in that step, naming its controls (*Choose **All items**, or **Only some
  items** and say which…*), not a description of the step. A step that can't work yet shows its
  first need in place of its summary (*Add your feed first*, *Choose a publication first*, *Map an
  author field first*). The ⓘ is a popover that opens on click, not hover, as in
  [0297](./0297-sign-in-names-seed.md). No eyebrow above the step heading and no paragraph under
  it, and the Feed, Which items and Publication sections draw no label of their own. The Publish
  step's facts about Arweave, the attestation and Unpublish are in its ⓘ; the step itself shows
  the status line, or what to choose first.
- **The page takes the whole window.** The app's top bar and left nav are gone while it is open;
  **← Back to Auto-publish** before the title goes back to the list. It says *Back* because the
  missing nav is what a lost owner looks for.
- **The feed loads as it's typed.** There is no **Load sample** button: once the address looks
  like a URL and typing pauses, the feed loads; **Reload feed** under the field loads it again. A
  saved feed loads when the page opens, as before.
- **Which items is a switch.** *Publish* [**All items** | **Only some items**]. *Only some items*
  opens one condition (field, comparison, text to match) under *Publish an item when this is
  true*; with two or more, an [**all** | **any**] switch joins them. Removing the last condition
  returns to *All items*. Under it, how many of the feed's items now match and whether the
  previewed one does. The field and comparison use the map's own dropdown. It replaces
  [0139](./0139-feed-map-is-a-sequence.md)'s When section in this layout; the old layout keeps it.

### Items

- What 0120 and 0153 called Runs, on its own tab: the held, queued, failed and published items,
  with Check now and Try again. Its own words are unchanged until the tab's own record.

### Behind a flag

`auto-publish-redesign` (0291), on in development, preview and staging. With it off, the page is
today's.

## Alternatives

- **A node canvas** (round 1, A). Kept as a second view for a later record; refused as the editing
  surface, because owners edit one step at a time.
- **Start from the page** (round 1, C). Refused as the page's shape; its hover links between a
  setting and the part of the page it fills are kept, above.
- **Keep one page and collapse finished sections.** Refused: the sections still compete, and the
  post is still nowhere.

## Consequences

- `FeedMapPage` draws one of two layouts over the same hooks; no hook changes for the layout.
- The hover links key on FieldMapper's `data-property-name` on each row and the `data-map-field`
  that `PostArticle` writes on each part when given `fieldMarks`; the public page doesn't pass it.
- The preview is the client's composition. It becomes the server's dry run when Phase 2 of
  "Spec: Auto-publish — test it before it runs" ships.
- Editing a running feed keeps today's Save, which pauses it, until Phase 3's Update.
- Not built here: the Pipeline view, first run, and Items' own record (its name and
  Needs you). Each needs its own change.
- Cost: on a narrow window the three panels stack; the post drops below the settings.
