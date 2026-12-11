# 0153 — Runs show each run's state at a glance; Try again; Save and Run test while on

- **Status** — Accepted
- **Date** — 2026-10-01
- **Argued in** — no study — decided in review (local end-to-end walk,
  "Design: Auto-publish end to end, locally")
- **Supersedes** — [0152](./0152-check-now.md)’s placement (*below the runs*); the raw
  `status` word on Runs rows
- **Extends** — [0150](./0150-test-and-turn-on-wait-for-save.md), principles 10, 12, 13, 16, 17

## Context

Runs printed the server's status code (`awaiting_signer`, `sealed`, `failed`) in mono. Nothing
told an author at a glance that a run was working, had published, or needed them. A failed
run offered nothing to do about it. And while on, Save and Run test stayed enabled with
nothing changed: Save would silently pause the automation, and Run test tested the map
already running.

The obvious answer — green for done, red for failed — is ruled out. Red means *no copy of
this exists anywhere else* (principle 10) and no state is a warning (12). A failed run's item
is still in the feed. A published run, though, is a record anyone can check, which is exactly
what the seal means (16).

## Decision

**Each run row has one 15px slot before its title and a word that leads its meta line.**

| Run | Slot | Word | Right column |
| --- | --- | --- | --- |
| detected, mapped | ink spinner (static under reduced motion) | *Preparing…* | — |
| awaiting_signer | ink spinner | *Publishing…* | — |
| sealed | the seal, `--seal`, 15px | *Published* · uid | — |
| failed | — | **Failed** — {reason} | **Try again** |
| held | — | **Held** — {sentence} | **Try again** |
| skipped | — | *Skipped* — {reason} | — |
| Tested | — | *Test* — {reason or *Not published.*} | — |

- Failed and held are **bold ink**, not a colour; the word carries the state and Try again is
  the glanceable signal (13: a fact or a button). No red, no yellow, no green.
- Try again calls the existing retry (re-maps with the current map, keeps the item's key, so
  it can never publish twice). Offered only while on, because the server refuses it while
  paused (15); paused rows say *Turn on to try again.* instead.
- **Check now moves to the Runs heading**, right of the rule, with *You can check again at
  {time}.* beside it. Still away from Pause.

**While on, Save and Run test wait for a reason.**

- Save is disabled whenever the page matches the last save, on or off.
- Run test is enabled only for a saved map that is **not** running.
- On, unedited: *Running the saved map. To change it, edit and Save: saving pauses
  Auto-publish until you Run test and Turn on again.*
- On, edited: *Save first: {what} changed since the last save. Saving pauses Auto-publish
  until you Run test and Turn on again.*

## Alternatives

- **Red for failed.** Refused (principle 10). Offered and declined in review.
- **A check mark for published.** Refused: an attestation is a record, not an approval (16).
- **Test the running map while on.** Refused: the live map is what's being exercised; test a
  change after saving it, which pauses.

## Consequences

- Phase 3's live draft ("Spec: Auto-publish — test it before it runs",
  0146) will replace *saving pauses* with *Update*; the copy here changes with it.
- `runRowState` in `feedMapFirstPublish.ts` owns the mapping from server status to row.
