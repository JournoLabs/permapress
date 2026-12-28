# 0346 — A feed that never linked is held in its own words, and what the check can't read isn't a missing link

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0345](./0345-a-feed-publishes-only-while-its-site-links-back.md),
  [0221](./0221-notifications-are-settings-and-email.md)

## Context

0345 says when a feed's site is checked and what happens when the check doesn't pass. Building it
raised nine questions it doesn't answer. The first four change what an author sees or who can
pass, as does the last; the rest are about when a check counts.

## Decision

1. **A site that never passed is held with its own sentence:** *{site} doesn't link to your
   PermaPress page.* 0345's *no longer links* stays for a feed that passed before.
2. **A recent post is one of the feed's own five newest items,** not of the site's main feed.
3. **An item with two `dc:creator` elements names two authors.** One string, such as *Ana and Bob*,
   is one name.
4. **The one-time email to owners of feeds already on has no row in Settings.** It is the exception
   to 0221's rule that every email has one.
5. **A pass is stored per feed,** as well as per wallet, site, publication and chain.
6. **The 30 days start at the first scheduled poll cycle after the flag is on.** That cycle dates
   every feed that is on without a date, and emails its owner. A feed turned on while the flag was
   off is one of them. An email that fails is sent by a later cycle.
7. **A PermaPress page that can't be opened is a check that couldn't finish,** not a missing link.
   Turn on is refused with *Couldn't read {site} to check its link*; items go on publishing for
   0345's 7 days. A Re-publish still counts it as no link.
8. **When the chain can't be read, items wait** and the check runs again. Nothing is held.
9. **The author's own page is the one the feed is served under,** after redirects, and only when
   neither address has a query. An address on one author's page can redirect to the whole site's
   feed, or carry a query that names someone else.

## Alternatives

- **One sentence for every hold.** Refused: *no longer links* is false for a feed that was on at
  ship and never linked, and for one whose site address changed.
- **Recent posts from the site's main feed, as Re-publish reads them.** Refused: a contributor could
  map another author's feed, which names one author, and pass on a link in their own post.
- **Split *Ana and Bob* into two names.** Refused: it is a guess, and some names contain *and*.
- **An *Always sent* row for the one-time email.** Refused: it would describe an email most people
  never get.
- **Share a pass between feeds of one site.** Refused: the author's page, recent posts and the
  phrase count for one feed only, and sharing the rest would save one read a day.
- **A command that starts the 30 days at deploy.** Refused: it is a step someone can forget, and it
  can't follow a flag that is on for testers only.

## Consequences

- Two feeds of one site are each checked, and each can be held.
- A feed crediting two people in one string can pass on a link in a recent post.
- While the Reader or the chain is down, a feed can't be turned on.
- Items waiting on the chain read as **Preparing…** until it answers.
