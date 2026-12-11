# 0166 — A row that arrives while you are looking makes room, then fades in. Several arrive as one move, then in reading order

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — the loading-states click-through (flow 6) and study 23 §03, §04, §06 (M1, M2,
  M4, M7)
- **Supersedes** — —
- **Extends** — [0164](./0164-loading-never-replaces-content.md), [0165](./0165-motion-tokens.md)

## Context

0164 stopped loading from hiding rows, and lists now pull new records from EAS while the author
is on them. That means rows can appear while someone is looking: a post Auto-publish just sealed,
a version from another client, a row coming back from Trash via Undo. Popped in, the rows below
jump by a row's height with nothing to explain it.

## Decision

**A row that arrives while the author is looking first makes room, then fades in.**

- Its slot opens from nothing to the row's height over `--motion-enter`, pushing the rows below
  it down. Then the row fades in over `--motion-fade`, starting `--motion-fade-lead` before the
  slot finishes opening.
- **Several rows at once open together, so the list moves once.** Then they fade in from top to
  bottom, `--motion-stagger` apart, with the gaps never adding up to more than
  `--motion-stagger-budget`. One row takes 480 ms, three take 800 ms, a dozen take 960 ms.
- **A row lands where its sort puts it.** Lists are by date, so new rows can arrive between old
  ones. They never arrive at the top and get re-sorted later.
- **Only what the author watched change.** Nothing animates until the list has settled once:
  first load, a cold reload and rows drawn during *Loading…* are static (study 23 M1).
- **A row that lands above the viewport doesn't animate,** and the browser's scroll anchoring
  keeps the author's place (M7).
- **A row whose own data is still loading waits shut,** for up to 2 s, then opens. If it never
  loads, it simply appears.
- No highlight wash, no slide and no scale. The fade says *new*; nothing says *look here*.

**Leaving is the same motion reversed (M2):** the row fades, then its slot closes, at about 70%
of the entrance's duration and accelerating. The motion is recorded here; the exit token and the
deferred removal that Trash would need are not built yet.

## Alternatives

- **Pop in.** What shipped. The rows below jump.
- **One row at a time** (open, fade, then the next). Mocked in flow 6. Two rows took 810 ms and
  the list moved twice; it read as theatrical.
- **New rows always at the top.** Refused. A row that sorts lower would then have to move,
  which is the pop this exists to remove.
- **Optimistic rows** before the record is read. Refused in 0164.
- **A motion library.** Not needed. Grid rows `0fr → 1fr` animate to the real height without
  measuring, and the rest is opacity.

## Consequences

- `components/Page/ArrivingRow.tsx` wraps every row in Posts, Publications, Portfolios and
  Identities, arriving or not, so neighbours never remount. `hooks/useArrivingRows.ts` works
  out which ids are new and each one's delay from the 0165 tokens.
- `.imprint-arrive`, `.imprint-arrive-wait` and their keyframes live in
  `@permapress/imprint/styles.css`.
- Not yet: leaving rows (Trash and Unpublish remove the row at once), and the Auto-publish and
  Runs lists, which don't use `useItems`.
