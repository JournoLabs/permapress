# 0224 — Support access ships first for feeds that are off

- **Status** — Accepted; the table for a feed that is on **extended by
  [0250](./0250-try-again-is-turn-ons-trust.md)** (Try again and Release)
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review
- **Supersedes** — [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)'s *Support
  access ships after Update*

## Context

[0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md) holds support access back until
a running feed can be edited as a draft and Updated without being paused (0146, Phases 2 and 3 of
"Spec: Auto-publish — test it before it runs"). Saving a change to a feed that is on
turns it off until it is tested and turned on again (0153), and items that arrive meanwhile are
missed (0149). An owner who asked support to fix one field would come back to a feed that is off.

Neither phase is built, and both now belong to the redesign of the Auto-publish edit screen, which
has no date. Customers want help now, and the most common request, setting up a new feed, never
touches a running one.

## Decision

**The first release of support access lets support work on feeds that are off. A feed that is on
is read-only to support, apart from assigning author names and Turn off.** Everything else in
0219, 0220, 0221 and 0223 ships as decided.

### What support can do in the first release

| on a feed that is | support may |
| --- | --- |
| off | change the feed, the map, When and the unassigned-author rule; Save; Run test; Turn on with **Turn on** and an active grant (0219) |
| on | read it; assign author names (written at once, never pauses, 0185); Turn off |
| not there yet | create it, off, with **Create Auto-publish** (0219) |

- **The server refuses the rest.** A support write that would change a running feed's
  configuration gets `409 {"error": "support_feed_is_on"}`. Owner writes are unchanged.
- **Turn off is for stopping a feed that is doing harm, not for editing it.** Turning a feed off
  misses what arrives while it is off, and turning it back on re-reads the baseline (0149). The
  product can't tell the two intents apart; the staff line below says so, and 0221's email tells
  the owner either way.

### Support mode on a running feed

The page draws the feed as it is, without Save or Run test. The authors list and Turn off stay.
A line for staff, under the support line, in `--ink-3`:

> This feed is on. Support can't change it while it runs: saving would turn it off, and items
> that arrive meanwhile wouldn't be published. Ask the owner to pause it. Turn it off only to stop
> it doing harm.

### What the owner reads

The Settings notice (0219) says what the first release does, no more:

> **PermaPress support can work on your Auto-publish**
> Support can set up your Auto-publish feeds, change ones that are off, run tests and turn
> Auto-publish off. We email you when support changes something. Support can't create
> publications or identities, delete an Auto-publish or see your billing.
>
> **Support access** — Support can change and test your Auto-publish feeds while they're off.

**Create Auto-publish** and **Turn on** keep 0219's sentences. The checkout line (0219) is
unchanged: it already says only *change and turn on*.

### What waits for Update

- Support changing a feed that is on.
- 0219's notice copy (*Support can change a feed's map and When…*) and its **Support access**
  sentence, which return when Update ships.
- The `support_feed_is_on` refusal, which goes when Update ships.

## Alternatives

- **Wait for Update and the redesign (0219 as written).** Refused for now: it has no date, and
  setting up a new feed doesn't need it.
- **Let support Save a running feed, with a warning that it turns off.** Refused: it is the
  outcome 0219 was written to avoid, and owners expect a feed support touched to still be on.
- **Support pauses, edits and turns back on.** Refused as a product path: Turn on re-reads the
  baseline, so items that arrived during the edit are missed. Staff are told not to (above).
- **Turn off withheld from support in the first release.** Refused: support needs a way to stop a
  feed that is publishing the wrong thing, and the owner has already granted it (0219).

## Consequences

- The Settings copy changes twice: this record's version at the first release, 0219's when Update
  ships.
- When Update ships, a record should lift this one's limit and remove `support_feed_is_on`.
- Build order and the full list are in
  "Plan: Support access to Auto-publish"
  *First release*.
