# 0350 — A stopped publish doesn't say what stopped it, and one waiting for Retry stays on the card

- **Status** — Accepted
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review (code review PP-0261, PP-0266)
- **Supersedes** — the words for an `interrupted` publish quoted in
  [0304](./0304-an-open-tab-takes-over-a-closed-tabs-publish.md) and
  [0295](./0295-a-publish-no-tab-runs-waits-for-the-next-load.md); for a publish waiting for Retry,
  [0262](./0262-no-run-needs-its-dialog.md)'s *it stays until opened*
- **Extends** — [0275](./0275-a-failed-attestation-always-has-a-way-out.md)

## Context

The Running card said *Stopped when the tab closed. Publish again to finish it.* for every publish
marked `interrupted`. Seed marks a publish `interrupted` when its tab closed and it can't resume, and
also when the author presses Stop. The row doesn't say which, so an author who pressed Stop was told
their tab closed. (An account change leaves the row in progress, and 0304's words cover it.)

The card also took a publish waiting for Retry off the card when the author opened it, though the run
hadn't ended. For a section or clip, which has no edit page, the card was the one pointer to it.

## Decision

1. **The card's line for an `interrupted` publish is *Stopped before it finished. Publish again to
   finish it.*** Activity still labels the run *Canceled*.
2. **Opening a publish that waits for Retry leaves it on the card.** It goes when the run ends or the
   author presses **Dismiss** on the row. Opening a run that has ended still puts it away.

## Alternatives

- **Name the cause.** Refused: the saved row has no field for it, so the card would be guessing.
- **Say *You stopped this* when Stop was pressed in this tab.** Refused: another tab, or this one
  after a reload, would give a different sentence for the same run.

## Consequences

- An author whose tab did close is no longer told so.
- A row the author can't settle yet, such as one whose attestation may still land, stays on the card
  until they dismiss it.
