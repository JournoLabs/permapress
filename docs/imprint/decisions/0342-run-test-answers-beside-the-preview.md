# 0342 — Run test answers in the Publish step, beside the preview

- **Status** — Accepted
- **Date** — 2026-12-26
- **Argued in** — no study — decided in review, from a click-through of the Setup page
- **Supersedes** — for the layout of [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)
  only: [0123](./0123-run-test-is-a-plan-guest.md)'s guest on Run test;
  [0141](./0141-plan-would-skip-when.md)'s and [0232](./0232-plan-would-hold.md)'s place for *Would
  skip* and *Would hold*; 0141's one sample per test; 0298's Publish step showing only the status line
- **Extends** — [0118](./0118-save-test-turn-on.md), [0150](./0150-test-and-turn-on-wait-for-save.md),
  [0236](./0236-plan-prints-no-count.md)

## Context

Run test opens a full-viewport guest with Plan, Page, HTML and Sample (0123). 0298 put the post
beside the settings, so Page repeats what is already on screen, and the guest covers the settings
the owner may need to change. It also answers for one item, and the item with an unassigned author
or a skipped category is often further down the feed.

What the page can't work out for itself is what the server would do with each item. The API now says
so per item: an outcome, its reason, and the field or condition behind it.

## Decision

**Run test opens the Publish step and lists up to five items, each with the server's answer. The
post stays on the right. Nothing is published, and no run is written.**

- **Which items.** The one in the preview and the newest others, five at most, in the feed's order.
  The previewed item is tested first and the rest one at a time. Every item is read from one copy
  of the feed. The heading counts (*Tested 2 of 5*). **Stop** keeps the answers so far.
- **Four answers.** *Would publish*, *Would hold*, *Would skip*, *Would fail*, with the reason on
  the same line. Only *Would fail*'s icon uses `--fail`; the others are ink. None is green or blue.
- **The open row.** *Would publish* lists what would be stored on Arweave, by name, and *The post
  and its first version* under the chain's name, with no count (0236). The others have one action:
  **Decide who this is** (Authors, on that name), **Choose another source** (Shape the post, on that
  row), **Open Which items**, or **Test again** for that item alone.
- **The preview.** A tested item is drawn from what the server returned, with its answer on a line
  under the arrows. The part behind a hold is marked with `--rule`; a skipped post is dimmed.
  **Post**, **HTML** and **Feed item** are text toggles in the preview's head, with or without a
  test.
- **Fixing.** An action opens its step with a note on top: the item, its answer and **Back to the
  test**. After a change it says *Changed. Save, then run the test again to check it.*, or *Changed.
  Run the test again to check it.* for an author, whose assignment is written at once
  ([0185](./0185-assigning-a-name-is-not-a-map-edit.md)).
- **Out of date.** A test belongs to the settings it ran on. When they differ the list dims under
  *Settings changed since this test* and the preview goes back to the live composition. Undoing the
  edit brings the test back. Publishing an identity that an entry already names isn't a change.
- **When it can't run.** *The test didn't run.* or *The test stopped.*, with the reason. The browser
  never composes an answer in the server's place.
- **The capability.** `auto-publish-redesign` names `auto-publish.test-outcome` under `api`
  ([0291](./0291-a-feature-can-ship-dark-per-environment.md)). Where the API doesn't list it, the
  older layout is drawn.

The older layout and Re-publish's test results ([0328](./0328-test-suggests-posts-and-approval-waits-for-one.md))
keep 0123's guest.

## Alternatives

- **Trim the guest to Plan.** The least work. Refused: it still covers the settings and the post.
- **An answer line in the preview for one item, with no list.** Refused: one item rarely shows the
  unassigned author or the skipped category further down the feed.
- **One request for all five items.** Refused: it takes as long as every page and file together,
  with nothing to show and nothing to stop.

## Consequences

- Run test moves the owner off the step they were editing. **Back to the test** and the steps are
  the way between them.
- The whole redesign, with the Re-publish tab in it, is hidden wherever the API lacks the
  capability, so the API deploys first. The page waits for `/api/version` before it draws, and says
  *Opening Auto-publish…*.
- Results last for the visit. A reload drops them.
- **Turn on** stays available when some items would hold.
- Unsaved edits still can't be tested (0150).
