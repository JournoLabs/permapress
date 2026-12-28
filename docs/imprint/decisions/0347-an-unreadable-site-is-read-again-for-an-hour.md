# 0347 — An unreadable site is read again for an hour before its items are held

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0345](./0345-a-feed-publishes-only-while-its-site-links-back.md),
  [0346](./0346-what-counts-when-a-feeds-link-is-checked.md)

## Context

0345 lets a feed go on publishing for 7 days after its last pass while its site can't be read. The
site is read only when an item arrives, so the last pass of a feed that posts less than weekly is
always older than that. One timeout at the moment its item arrived held the item and sent an email.

## Decision

Past the 7 days, or for a site that never passed, a new item waits while the site is read again
about every 7 minutes.

1. **The item publishes at the first read that finds the link.**
2. **It is held once the site has been unreadable for an hour,** with 0345's sentence and one email.
3. **A read that finds no link holds it at once.** Only a site that can't be read gets the hour.
4. **While it waits, the item reads as Preparing…** with *Couldn't read {site} to check its link.
   Trying again.*
5. **The hour belongs to the outage, not the item.** An item that arrives, or is tried again, after
   the hour is held after one read. A failed read more than 30 minutes after the read before it
   starts a new outage.

Turn on and **Check** still answer from one read, because the author is there to press again.

## Alternatives

- **Two or three retries seconds apart.** Refused: a deploy or a restart outlasts them.
- **A day of retries.** Refused: an author whose site blocks PermaPress would hear about it a day
  late, and the post would sit unpublished without a reason to act.
- **Publish while the site can't be read, however old the last pass.** Refused: blocking PermaPress
  would then be a way around the link.

## Consequences

- An outage longer than an hour still holds the item, and the author has to try it again.
- A site that blocks PermaPress is read about nine times for the first item, then once for each
  item after it while the outage goes on.
