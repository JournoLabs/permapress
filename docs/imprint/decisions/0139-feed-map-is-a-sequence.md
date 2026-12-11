# 0139 — The feed map is a sequence: Feed, When, Publication, Map

- **Status** — Accepted; *sections stay open once unlocked* and the one-page layout **superseded by [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)** in the redesigned layout (one step's settings at a time)
- **Date** — 2026-09-25
- **Argued in** — study 20
- **Supersedes** — [0120](./0120-feed-map-chrome-after-wells.md)’s *Publication → Feed → Map → Runs* page order, and the leftover that Load sample waits on a publication
- **Extends** — [0118](./0118-save-test-turn-on.md), [0110](./0110-feed-map-publication-is-a-name.md), [0120](./0120-feed-map-chrome-after-wells.md)

## Context

0120 kept four sections on screen and Publication first because Connect once
needed a seed uid. [0110](./0110-feed-map-publication-is-a-name.md) already
loosened that: mapping and Load sample do not need a uid. First-run authors still
met a destination picker, a disabled URL, and an empty Runs fact. When a feed
should publish only some items, that long form had no place to say so.

Study 20 argued the first run is a sequence and a return visit is the same form.
0109’s “wizard refused” is about replacing FieldMapper. It does not forbid
hiding a section the product cannot perform yet.

## Decision

**Page order is Feed → When → Publication → Map.** Runs is not a setup step.

- The page opens on Feed. Load sample needs a URL and a billing session. It does
  not need a publication.
- When is omitted until a sample exists. Default is all items.
- Publication is omitted until the feed has answered. A title created here is
  still a name on this page ([0110](./0110-feed-map-publication-is-a-name.md)).
- Map is omitted until a publication exists and a sample is loaded.
- Empty Runs is omitted on a first visit with no pipeline. Pipeline facts stay
  on Map’s commit row ([0120](./0120-feed-map-chrome-after-wells.md)).
- Save, Run test, and Turn on stay the Map commit row
  ([0118](./0118-save-test-turn-on.md)). Turn on remains the page’s one
  `--press`.
- Sample stays a labeled hairline on Feed (0120). Moving it onto Map is a later
  restyle, not this record.

Phase 1 does not collapse finished sections to a fact and Change. Sections stay
open once unlocked.

## Alternatives

Keep Publication first — refused; it disables the URL for a rule 0110 already
retired.

A numbered wizard or a route per step — refused ([0109](./0109-feed-map-is-a-paper-tool.md)).

Grayed next cards — refused; they offer an action the product cannot perform.

## Consequences

- `FeedMapPage` reorders and gates sections.
- Principles that cited 0120’s four-section order cite this record for order.
- Sample chrome, well Preview, and the commit row remain 0120.
