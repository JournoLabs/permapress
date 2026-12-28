# 0345 — A feed publishes only while its site links back to the author's PermaPress page

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0321](./0321-a-re-publish-needs-a-link-back-from-the-site.md),
  [0325](./0325-the-link-back-is-the-site-step.md), [0118](./0118-save-test-turn-on.md),
  [0149](./0149-off-means-missed.md), [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)

## Context

0321 makes a Re-publish wait until the site links back to the author, because publishing someone
else's site is an anti-goal and permanent. It left Auto-publish's feeds as they were. A feed's
address is public, so a Premium account can map a feed it has nothing to do with, turn it on, and
publish every new item under its own name.

0321's rules fit a feed with three exceptions:

- **A Re-publish ends and a feed doesn't.** A check at Turn on says nothing about the site a year
  later, and 0321's phrase lasts 7 days.
- **A feed can carry many writers.** 0321 accepts a link in a recent post. On a magazine's feed, one
  contributor's bio link would then cover everyone's posts.
- **Feeds are already on.** Applying the rule at once would stop them without warning.

## Decision

**Turning a feed on needs the link back, and so does each item it publishes. Save and Run test
don't, because they publish nothing.**

### What is checked

- **The site** is the address the feed gives as its own (the channel's `link`), or the root of the
  feed's host when it gives none. A pass covers that host and path, as in 0321.
- **An author's own feed.** When the feed's address sits under a page of the site
  (`/author/ana/feed` under `/author/ana/`), a link on that page counts too, for that feed only.
- **What counts** is 0321's: a link to an identity page of the wallet or its managed account, to the
  page of the publication the feed publishes to, or to a `/@handle` that opens one of them. Comments
  and `rel=ugc` links don't count.
- **A link in a recent post counts only when the feed's items name one author or none.** When they
  name two or more, the link has to be on the home page, an about page or the author's own page.
  The phrase follows the same rule.
- **The phrase** must be found within 7 days of being shown. Once found, it counts for that feed for
  as long as it stays on the site.

### When it is checked

| Moment | Rule |
| --- | --- |
| **Turn on** | Checked every time, before the feed is read for its baseline (0149). No pass, no Turn on. |
| **Update** while on | Checked when the feed's address or its publication changes. No pass, and the update is refused; the feed goes on with its saved settings. |
| **An item is about to publish**, new or changed ([0269](./0269-an-item-that-changes-in-the-feed-publishes-an-update.md)) | Checked when the last pass is more than 24 hours old. A feed with nothing new is never checked. |

### When the check doesn't pass

- **The link is gone:** the item is **Held**, with *{site} no longer links to your PermaPress page.*
  The feed stays on, so later items are held rather than missed (0149).
- **The site can't be read:** that isn't the same as gone. Items go on publishing for 7 days after
  the last pass. After that they are held, with *Couldn't read {site} to check its link.*
- **The link is back:** new items publish. Held ones offer **Try again** and wait to be asked (0248).
- **One email** goes out when the first item is held for this reason, and none again until the feed
  has passed. It is its own kind under Notifications, on by default
  ([0221](./0221-notifications-are-settings-and-email.md)).

### Where the author sees it

- **In the Feed step**, under the address: 0325's list of pages with **Copy**, the phrase, and
  **Check** in ink outline. A pass reads *Linked · {site}* in ink, never blue.
- **Turn on** without a pass: the Publish step says *Link {site} to your PermaPress page first*, and
  opens the Feed step.
- **Support** gets the same check when it turns a feed on
  ([0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)). It can't skip it.

### Feeds already on

A feed that is on when this ships goes on publishing for 30 days without a pass. Its page says
*Link {site} to your PermaPress page by {date}. After that, new items are held.* Its owner gets one
email that day, always sent, naming each such feed. Turning it off and on again needs a pass at
once.

### A site the author doesn't run

Someone who writes for a site and can't put a link on it can't turn on that site's feed. They can
map their own author feed if their author page can carry the link, or bring in each piece by its
address ([0080](./0080-bring-in-is-one-flow.md)).

## Alternatives

- **Check at Turn on only.** Refused: a domain can change hands, and the feed would go on publishing
  the new owner's posts under the old owner's name.
- **Check at every poll.** Refused: it reads a site many times a day for feeds with nothing new.
- **Turn the feed off when the link goes.** Refused: by 0149 everything that arrives while off is
  missed, so a theme change that dropped the link for a day would lose that day's posts.
- **DNS or a well-known file.** Refused by 0321 as the way in, because hosted platforms allow
  neither. Either could be added later as another way to pass.
- **Ask the author to confirm they own the feed.** Refused: anyone can say yes.
- **Leave feeds already on alone for good.** Refused: they are the gap this record closes.
- **Let a contributor publish the items that name them.** Refused for now: the name in a feed is
  text, and nothing ties it to the wallet. It needs its own record.

## Consequences

- **This doesn't stop every copy.** Someone who copies posts onto a site they run will pass. The
  check shows that the author controls the source, not that they wrote it.
- **Two ways through remain on a site with many writers.** A home page that prints posts in full can
  show a contributor's link, and a feed that names no authors looks like it has one.
- permapress-api: 0321's check is tied to a Re-publish's row. It needs a form that takes a wallet, a
  site and a publication, and a pass stored for those three on each chain. Re-publish keeps its own
  check at each approval.
- The check joins the publish path, so it has to finish before the item joins 0248's queue. One slow
  site must not hold up other feeds.
- After a pass, the page the link was found on is read first, so the usual check stays small.
- The app and the API ship behind one flag, `feed-link-back`
  ([0291](./0291-a-feature-can-ship-dark-per-environment.md)). The 30 days start in each environment
  when its flag turns on, so the API records that date.
- A new notification kind, and two emails.
- Open question 30 (reaching an author about a held item) is answered for this reason only.
- Principle 78 gains the rule: a feed publishes only while its site links back.
