# 0269 — An item that changes in the feed publishes an update once it settles, and its preserved copy waits longer

- **Status** — Proposed
- **Date** — 2026-11-04
- **Argued in** — no study — decided in review; the redesign's *When an item changes in the feed*
  control (`design/auto-publish-rethink`, round 3 Setup and Story)
- **Supersedes** — the *Same guid never seals twice* expectation in
  "Design: Auto-publish end to end, locally" scenario 6
- **Extends** — [0149](./0149-off-means-missed.md), [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md),
  [0224](./0224-support-access-ships-first-for-feeds-that-are-off.md), [0250](./0250-try-again-is-turn-ons-trust.md),
  [0253](./0253-a-history-row-is-a-publish.md), [0258](./0258-earlier-versions-is-an-attested-property.md),
  [0264](./0264-a-preserved-copy-sits-beside-the-record.md)

## Context

Publishers edit stories after they reach the feed. One 2024 study of 608,723 articles from U.S.
news sites found a text change in 166,712 of them, about one in four. Feeds keep the same guid
through those edits.

Auto-publish ignores them. `poll_pipeline` skips any `item_key` that already has a run
(`services.py`), and the unique constraint on pipeline and `item_key` allows one run per item. No
record decided this; the e2e handoff lists it as expected behavior. So a post keeps the text the feed
first sent, after the publisher has corrected it, on the page readers open.

Authors chose their feed as the source, so most will want the copy to follow it. Several cases cut
the other way:

- **Some changes aren't edits.** A feed may switch to excerpts or go behind a paywall, a CMS
  migration or template change may rewrite every item at once, or a compromised site may push
  defaced text. An automatic update signs any of these with the owner's key.
- **An edit is public.** Each update adds a Publish row and a diff (0253, 0254). A string of typo
  fixes becomes a visible history, and each body change pays for storage again.
- **The owner may have edited the post in PermaPress.** An update from the feed would overwrite that
  edit.

Other platforms differ. Feed readers key on the guid and vary in whether they refresh a changed item.
Email tools can't recall a send, so they ignore edits unless the guid changes. The Apple News plugin
for WordPress makes updating published articles a setting. Nostr long-form events replace earlier
versions on relays, which can lose the history PermaPress keeps.

The redesign already draws the choice on the Publication stage, as two chips: *Publish an update*
and *Leave it*.

## Decision

**When a published item changes in the feed, Auto-publish publishes an update after the item has
been stable for a while. Changes that look like damage wait for the owner. A preserved copy waits
until the post has been stable for much longer.**

### The setting

*When an item changes in the feed* has three choices:

| choice | what happens |
| --- | --- |
| **Publish an update** | the change is published as a `patch` Publish once it settles |
| **Ask me** | the change waits in *Needs you* with its diff; the owner publishes it or leaves it |
| **Leave it** | nothing; the post keeps the version it has (today's behavior) |

- **Default:** *Publish an update* on an Auto-publish created after this ships. Every existing
  Auto-publish starts on *Ask me*, because its owner turned it on for new items only.
- **It applies to items Auto-publish published.** An item published by hand from *Already in the
  feed* (0176) counts. A baseline item with no run doesn't.

### What counts as a change

- **The source fields the saved map reads, normalized,** compared with what the last Publish used.
  Normalized means markup that parses to the same text, whitespace, and query strings on media URLs
  (CDN signatures, tracking parameters) don't count. Title, body, summary, byline names, feature
  image and media do.
- **Changing the map never republishes anything.** A map change applies to new items, and to
  published ones only when their source changes. Otherwise one edit to the map would rewrite every
  post still in the feed under the owner's name.
- **Edit size doesn't decide whether a change is worth publishing.** Adding the word *not* is one
  word and may be the most important correction the item gets. Size is used only by the holds below.
- **A body extracted from the page** (*Extract the page from link*, 0113) is fetched again when the
  item changes in the feed (its `updated` date included), not on a timer. A page edited with no
  change to its feed item isn't caught.
- **An item that leaves the feed** has rolled off. That is never read as an Unpublish, and changes
  after it leaves aren't seen.

### Settling

A change publishes once the item has been unchanged for **30 minutes** of polls. A burst of edits
becomes one Publish carrying the newest text. The value is provisional, to be checked against real
feeds.

### Holds

These wait in *Needs you* with the diff, whatever the setting:

- **The body shrinks by more than half.** The feed may have switched to excerpts or a paywall.
- **The post changed in PermaPress since Auto-publish published it.** The current head doesn't match
  what this run published. Only the owner can release this hold (see Support).
- **More than five items change in one poll.** This suggests a migration, a template change or a
  compromised site. It holds every update from that poll and says why, once. New items keep
  publishing, and the owner decides whether to Pause.

Some things never happen automatically, under any setting:

- Republishing a post the owner Unpublished (0085).
- Publishing over a revoked seed (0081).

### Off and on

0149 applies to changes as it does to new items. A change that arrives while Auto-publish is off is
missed. At Turn on, the server records the current source of every published item as its baseline.
This costs little, because an update carries the item's full current text: the next change after
Turn on brings every earlier one with it.

### Preserved copies wait

A preserved copy (0264) is built for a Publish only once the post has had no newer Publish for a
quiet period. A Publish that a newer one replaces within that period gets no preserved copy, so
typo fixes don't each get a package, an anchor and a capture.

| choice | preserved copy |
| --- | --- |
| **After {7 · 30 · 90} quiet days** | default 30, provisional |
| **Every Publish** | a preserved copy for every Publish, as the archive work first planned |

- **Where:** a publication setting, with a per-post override in Details, as Earlier versions has
  (0258). The Auto-publish page shows the publication's value and links to it.
- **The package is built `asOf` the Publish's `at`,** so building it late gives the same bag as
  building it at once.
- **A capture of the original page isn't `asOf` anything.** It shows the source as it is when it is
  taken. A delayed capture is of a source that hasn't changed in the feed meanwhile, but a page
  taken down during the wait gets no capture. **Capture the original at the first Publish** is an
  option beside the setting, off by default until captures are priced.
- **A row waiting for its copy says nothing about one** (0264's *No anchor, no offer*).
- **Unpublish during the wait** cancels the job, as the anchor job already plans.

### On the Auto-publish page

In the redesign:

- **Publication stage:** the *When an item changes in the feed* chips become the three choices,
  with a fact under them: *Changes publish 30 minutes after the item stops changing. A change that
  removes half the text, or that would replace your own edit, waits for you.* The *Preserved copy*
  row sits with *The record* facts and shows the publication's value.
- **Items tab:** the Publish stage's fact counts updates (*27 published · 3 updated*). *Needs you*
  gets a *Changed in the feed* card per held change: the item's title, why it waits, the diff
  (0254) and **Publish update** or **Leave it**. *Leave it* keeps the post as it is until the item
  changes again. All items gains *Updated {n} times* under the outcome.
- **Run test** on an item already published says what the saved settings would do: *Published 2
  Nov. The feed's version differs in the body. With these settings it publishes an update.*
- **Changing the setting** is part of the saved configuration: a draft, then Update while on, Save
  while off.

### Support

0219's three permissions, applied to this setting:

| action | needs |
| --- | --- |
| change the setting to *Ask me* or *Leave it* | **Support access** (it publishes less) |
| change it to *Publish an update* | **Turn on**: it starts publishing under the owner's name without them |
| **Publish update** on a held change (shrink, many at once) | **Turn on** and an active grant, as Release in 0250 |
| release a hold for a post the owner edited | the owner only |

- **0224's first-release limit still holds.** On a running feed, support can't change this setting
  until Update ships, and `support_feed_is_on` refuses it.
- **Support's map edits never republish anything,** under the rule above. That is what makes it
  safe for support to fix a field on a feed set to *Publish an update*.
- **Runs credit an update to the feed, not to support.** A support change to the setting is
  recorded and emailed as any other (0221). Updates published under it aren't each emailed.
- A 0261 action, **Publish updates when items change**, may ask an owner on *Ask me* to switch to
  *Publish an update*. It isn't in the first release.

## Alternatives

- **Leave it, always (today).** Rejected as the default: the post keeps text the publisher fixed,
  on the page readers open. It stays a choice for owners who want the version as first published.
- **Ask me as the default for new feeds.** Rejected: hands-off owners are who Auto-publish is for
  (0219), and a queue nobody opens leaves posts uncorrected. Existing feeds get it, because their
  owners agreed to less.
- **Only publish changes above a size.** Rejected: above.
- **A new guid's item is a new post, and the old one is left.** Rejected as the change rule:
  `item_key` already tells the two apart, and a feed that changes guids on edit is a duplicate
  problem with its own fix.
- **Hash the raw XML.** Rejected: tracking parameters, signed image URLs and `lastBuildDate` change
  on every poll.
- **Delay the first Publish by the settle window, too.** Not now: newsroom feeds expect a post to
  appear at once. Worth offering if updates turn out to be common in the first hour.
- **`new_version` for each update.** Rejected for the reasons in 0211.
- **Unpublish when an item leaves the feed.** Rejected: feeds roll items off all the time.

## Consequences

- **Check first that `feed-publish` can publish a `patch` to an existing seed.** It only ever calls
  `Item.create`, and each process starts with an empty Seed DB, so it may need to load the seed by
  uid. The SDK hook blocked reading the publish code in this review, so this is unverified. If it
  can't, this needs an SDK handoff before anything else.
- **Check that the PublishAuthorization and session key allow a patch** on a seed Auto-publish
  created. Not verified.
- **A second kind of run.** `FeedItemRun`'s one-run-per-item constraint stays, and updates get
  their own rows, recording the run, the source they read, when it settled, and the result. The
  sealed run also stores the source it published, so the comparison has something to read.
- **Rewrite e2e scenario 6.** A `PATCH` to item 5 then waits 30 minutes and publishes an update.
  New scenarios cover a shrink hold, many changes in one poll, an owner edit, Unpublish, and Off.
- **Every update pays for storage,** paid from the owner's wallet as Publish is. No forecast on
  pipelines (principle 68).
- **Inclusions keep their pinned text** (0211). A title that pinned the earlier version shows it
  until its owner accepts the new one. Whether the title's owner is told isn't decided here.
- **The archive work starts its build after the quiet period, not at Publish.** 0264's
  *A Publish never waits for it* still holds. The handoff to the SDK (`seed-archive-phase-2-reply`)
  doesn't need to change: the build is still a job with an `asOf`.
- **Values to settle with real feeds:** the 30-minute settle, the half-length shrink, five items per
  poll, and the 30-day quiet period.
