# 0157 — The section is called Auto-publish, not Feeds

- **Status** — Accepted
- **Date** — 2026-10-05
- **Argued in** — no study — decided in review
- **Supersedes** — the *Feeds* label from the premium nav stub (`10c938d`, 2026-09-07); the
  *Feeds list* / *Feeds page* wording in 0109, 0110, 0118 and 0120 is read as *Auto-publish*

## Context

The premium nav stub shipped as *Feeds*, named after its input. Since 0149–0153 the page's
copy has called what it does *Auto-publish*: *Saving pauses Auto-publish…*, *Turn on*. An
author doesn't come here to manage feeds; they come here to have their posts published for
them. The nav said one thing and the page said another.

## Decision

**The section's author-facing name is *Auto-publish*.**

- Left nav item, page header on the list and on the map, and the `feeds` breadcrumb segment
  read *Auto-publish*.
- *Feed* stays where it means the RSS feed itself: *Map a feed*, *Loading feeds…*, the Feed
  step of the sequence (0139).
- The Django admin's app label (`verbose_name`) is *Auto-publish* too, so operators and
  authors use one name.

## Alternatives

- **Keep *Feeds*.** Refused: it names the input, not the action, and contradicts the page copy.
- **Automation / Autopilot.** Refused: *Auto-publish* is already the word on the page, and
  Publish is the author-facing verb (0085).

## Consequences

- The Django app is relabelled `feeds` → `auto_publish` (package, app label, tables), with a
  fresh `0001_initial` rather than an edited history: the records were disposable and an
  in-place rename leaves `feeds_*` index, sequence and constraint names behind.
  `drop_legacy_feeds_app` removes the old tables once per database. The last `feeds` code
  is permapress-api tag `pre-auto-publish-relabel`.
- The app route is `/auto-publish` and the API is `/api/auto-publish/*`, with no `/feeds`
  aliases: nothing outside the app called them. Earlier records that cite `/api/feeds/…`
  mean the same endpoint under `/api/auto-publish/…`. `Feed*` identifiers that mean the
  RSS feed (`FeedPipeline`, `feedMap*`) stay.
- Earlier records that say *Feeds page* or *Feeds list* are not edited; read them as this
  section.
