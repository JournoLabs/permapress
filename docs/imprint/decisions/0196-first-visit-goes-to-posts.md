# 0196 — A first visit that starts on another route goes to Posts, and Start opens there

- **Status** — Accepted
- **Date** — 2026-10-13
- **Argued in** — no study — decided in review (first entry on `/settings` never opened Start)
- **Supersedes** — *“on the first visit to Posts”* in [0191](./0191-first-run-is-a-start-modal.md)
- **Extends** — [0191](./0191-first-run-is-a-start-modal.md)

## Context

0191 opened Start by itself only on `/` or `/posts`. An author whose first entry was another route
(a link to `/settings`, a bookmark, a reload on a deep path) never saw it, and it would then open on
whichever later visit happened to reach Posts. That is neither the first run nor a moment the author
chose.

## Decision

**On the first visit, wherever it starts, the app replaces the route with `/posts` and opens Start.**
The other conditions are unchanged: once per device, not once a post of this author’s is published,
not before auto-connect and the EAS pull have settled, not after Hide. The redirect replaces history,
so Back does not return to a route the author never chose to leave.

## Alternatives

- **Open Start over whatever route the author entered on.** Refused in review: the steps lead to
  Posts, and a modal over Settings or a feed map frames the tool wrongly.
- **Keep 0191 and wait for Posts.** Refused: the welcome lands late, or mid-task.

## Consequences

- `StartModal`’s auto-open effect navigates before it opens. The route the author entered on is
  dropped, once. Until the checks settle, that route shows briefly.
- The decision no longer leans on Posts, the only route that pulls from EAS on view. Signed out,
  Start does not wait for a sync (there is nothing to pull). Signed in, it requests the pull itself
  before deciding.
