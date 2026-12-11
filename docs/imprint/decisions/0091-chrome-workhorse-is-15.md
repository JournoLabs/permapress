# 0091 — Chrome workhorse is 15px

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (daily use of the SPA against Ghost 6 admin)
- **Supersedes** — study 05’s 14.5px workhorse for **scan chrome** (nav items, list row titles); study 06’s 13.5px nav item. The reading scale (40 / 25 / 19) is untouched. Public card summaries stay 14.5 ([0069](./0069-public-post-list.md)).

## Context

Study 05 drew the type scale in Inter and put the workhorse at 14.5 — row titles and body copy the
same size, distinguished only by weight. Study 06 then shrank the nav to 13.5 so chrome would lose
to the page. Neither number was recorded. The shipped SPA inherited Tailwind `text-sm` (14px) on
the nav while `Row` titles had already moved to 15px.

Daily use against Ghost 6’s admin is what made the compression obvious. Ghost’s Ember admin sets
`html` to 62.5% and `body` to `1.4rem` (14px), then sizes the things you scan — sidebar items,
canvas titles, list names — at `1.5rem` (**15px**). Shade’s inherited `--text-base: 1.3rem` is
13px; that is a denser product and not the model.

Geist is not Inter. [0029](./0029-geist-over-inter.md) already warned that every tracking value
in the studies was set against Inter’s metrics. Geist’s lowercase is narrower at the same px, so
14 and 14.5 read as “small Inter.” The half-pixel was a study artifact; it does not rasterize
cleanly on 1× and it is not a Tailwind step.

[0088](./0088-authoring-app-is-a-tool.md) already said the authoring app is a tool. Study 06’s
13.5px nav was chrome-must-lose applied to type size. The same failure mode: a tool you use all
day should not make you squint.

## Decision

**Nav items and list row titles are 15px.** That is the chrome workhorse.

```
--text-chrome: 15px
```

- **Nav** — 15px. Inactive 400, current 700. No 500, no 600.
- **List row titles** — 15px / 700. Tracking at this size is `0` or at most `−0.008em`; it does
  not tighten further.
- **Meta, captions, timestamps** stay 12.5 / `--ink-3`.
- **Tags and pills** stay 11.5. That is still the floor for text.
- **Published prose** stays on the reading scale (40 / 25 / 19). A public directory row is chrome
  and uses 15; a public card title stays 17 ([0069](./0069-public-post-list.md)).

## Alternatives

- **Leave 14 / 14.5.** Rejected: Geist at those sizes is why the SPA feels compressed next to
  Ghost. The studies set them in Inter; the product does not ship Inter.
- **16px (`text-base`).** Rejected: that is document density, not tool density. It closes the gap
  to page titles (21 / 27) and makes a list look like a manuscript.
- **Match Ghost’s 1.65 body leading.** Rejected: 1.65 is for reading. Scan chrome stays 1.5.
- **Bump the whole scale.** Rejected: meta at 12.5 and pills at 11.5 are the hierarchy. Growing
  them with the workhorse erases it.
- **Keep study 06’s 13.5 nav so chrome loses.** Rejected: [0088](./0088-authoring-app-is-a-tool.md).
  The frame may recede in colour. It may not recede below a comfortable scan size.

## Consequences

- `text-sm` (14px) is not the chrome size. Buttons, form help, and incidental UI may stay on it
  until they are touched; they are not this decision.
- `--text-chrome` is 15px. The app applies it via `.imprint-chrome` (not a `text-chrome`
  utility — `tailwind-merge` treats `text-*` as colour and drops the size next to `text-ink`).
  Do not restate `14.5px` on those surfaces.
- Public card summaries at 14.5 ([0069](./0069-public-post-list.md)) are body, not chrome. Leave
  them until a public-tier type pass says otherwise.
