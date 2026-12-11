# 0168 — A row that leaves while you are looking fades out, then closes its gap

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — study 23 §04; built from [0166](./0166-rows-make-room-then-fade-in.md)’s rule
  that leaving is arriving reversed
- **Supersedes** — —
- **Extends** — [0165](./0165-motion-tokens.md), [0166](./0166-rows-make-room-then-fade-in.md),
  [0167](./0167-reduced-motion-means-nothing-moves.md)

## Context

0166 recorded that leaving is the reverse of arriving, at about 70% of the time and
accelerating, but left it unbuilt: Move to trash wrote the trash entry and the row vanished in
the same frame, so the rows below jumped up by a row’s height. Building it needs two things
0166 didn’t settle: the exit tokens, and the opacity curve for fading *out*.

## Decision

**A row that leaves a list while the author is looking fades out, then its slot closes.** The row
keeps its place while it goes and can’t be clicked.

| Token | Value | For |
| --- | --- | --- |
| `--motion-exit-fade` | `180ms` | The row fading out (about 70% of `--motion-fade`) |
| `--motion-exit-fade-ease` | `ease-out` | Its curve |
| `--motion-exit` | `220ms` | The slot closing after the fade (about 70% of `--motion-enter`) |
| `--motion-exit-ease` | `cubic-bezier(0.4, 0, 1, 1)` | Its curve: accelerating |

- **The fade eases out.** It is the time-reverse of arriving’s ease-in (0165). It drops quickly
  through the values that all read as *there*, then spends its time on the faint end, where the
  eye still sees the row going. An ease-in fade-out holds near full and then vanishes, the same
  pop 0165 removed from arrivals.
- **Several rows leave together**, without a stagger: the author did one thing to all of them.
- **Same exceptions as arriving:** nothing leaves with motion before the list has settled once; a
  row above the viewport drops at once; more than six rows leaving together (an account switch,
  a reset) drop at once; under reduced motion the tokens are 0 and the row simply goes.
- **The empty state waits** until the last leaving row has gone.
- **Undo brings the row back with the arrival motion.** If it comes back before it has finished
  leaving, it stops leaving.

## Alternatives

- **Close and fade together.** Mocked in study 23 §04. The gap closes under a row that is still
  half-visible, so the rows below slide over it.
- **An ease-in fade-out**, mirroring the curve rather than the time. Shown beside the built version
  in study 23 §04; it holds near full and then vanishes.
- **Keep the row and strike it through until Undo expires**, as the auto-publish delete does
  ([0158](./0158-delete-auto-publish-is-a-delayed-commit.md)). Not here: Move to trash is local and
  reversible at once, which is the *Undo after the fact* kind in
  [0159](./0159-a-toast-reports-what-you-just-did.md), not a delayed commit.

## Consequences

- `hooks/useLeavingRows.ts` keeps a removed row drawn at its old place, flagged as leaving, until
  `ArrivingRow` calls back after the exit tokens’ total. It is worked out during render so the row
  never unmounts mid-exit (its own `useItem` would come back empty).
- `ArrivingRow` gains `leaving` and `onLeft`; `.imprint-leave` and its keyframes live in
  `@permapress/imprint/styles.css`.
- `useTrashItems` is undefined until Dexie answers, and the four list pages count that as loading,
  so already-trashed rows no longer draw for a moment on load (and then leave).
- Applies to anything that removes a row while the list is up, not only Trash: an Unpublish from
  another client or a revoked seed found on the next pull leave the same way.
- Still not built: the *Moved to trash.* toast with Undo that 0159 asks for. Until it ships, Undo
  is from the Trash page.
