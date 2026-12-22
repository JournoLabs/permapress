# 0327 — Which posts is three presets over one list

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

0320 lets the author choose all, a date range or posts by hand. The three must stay one list, so the
author can start from a preset and adjust.

## Decision

- **A switch over one list**: *Every public post*, *From a date range* and *Posts I pick*. Each
  preset ticks rows in the same list.
- **A hand edit moves the switch to *Posts I pick*** and says what the preset would have ticked:
  *You changed the selection by hand. {preset} would tick {n}.*
- **Posts I pick** has Tick all, Clear, a year filter, Find, shift-click runs and *Show all*.
- **Under the list**: the server's count; *{n} posts will be published to {publication}, each as
  its own post, dated as {site} dates it.*; the rule for names not on the authors list; the
  permanence paragraph; the limit when the batch names one; and *Home for these posts* (0334).
- **Saving.** The selection is written to the server 600 ms after the last change. The batch to
  sign is always the server's, read from `GET …/approval`; the app never computes the list.

## Alternatives

- **Three separate screens.** Refused: switching would lose the hand edits.

## Consequences

- Without stand-ins (0251), a name with no entry follows the pipeline's rule by default: *hold the
  post for me*, *publish it as {identity}* or *publish it with the name only*, preselected to the
  pipeline's value, blank reading as hold. The confirm's stand-in line and the signed message's
  stand-in sentence are left out.
- Extends 0298's Which items.
