# 0336 — Re-publish is a tab on the Auto-publish page

- **Status** — Accepted. **The Delete clause superseded by [0341](./0341-an-unfinished-re-publish-blocks-delete.md).**
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

A Re-publish (0320) reads a site and publishes its posts with an Auto-publish pipeline's map. It
needs a home in the app that shares that map, and a way in for an author whose site has no feed.

## Decision

- **Where.** An Auto-publish page has a third tab, **Re-publish**, beside Setup and Items (0298).
  Its label reads *Re-publish · Publishing* or *Re-publish · Paused* while one is in progress.
- **Without a pipeline.** The Auto-publish list offers **Re-publish a site** beside **Map a feed**.
  It asks for the site and the publication and creates the Re-publish, which opens on a page of its
  own. When the server starts reading the site it creates a pipeline with no feed for it, and the
  page moves to that pipeline's Re-publish tab.
- **Its runs.** A Re-publish's runs list on its tab. Items lists a Re-publish run only while it
  needs the author, held or failed, under the eyebrow *From the Re-publish*; *All items* leaves
  them out.
- **Delete.** An Auto-publish with a Re-publish running or paused can't be deleted: More says *A
  Re-publish is running from this Auto-publish. Cancel it on the Re-publish tab first.*

## Alternatives

- **A page of its own.** Refused: the map, the authors list and the runs are the pipeline's, and
  the author would edit them in two places.
- **Every run in All items.** Refused: hundreds of old posts would bury what the feed sent.

## Consequences

- The tab is drawn only in the redesign (0298), behind `archive-migration` and
  `auto-publish-redesign`. The single-column page gets nothing, so shipping `archive-migration`
  needs the redesign in that environment first.
- A pipeline may have no feed. Setup then takes its sample from the posts the Re-publish read,
  says *This site has no feed. Setup shapes the post from the posts the Re-publish found.*, and
  saves without a feed; Turn on still needs one.
