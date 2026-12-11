# 0142 — The feed map page says what it does, not how it's built

- **Status** — Accepted; the page description and the map's label and intro **superseded by [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)** in the redesigned layout (the head is the title alone)
- **Date** — 2026-10-05
- **Argued in** — no study — specified in
  "Spec: Auto-publish — test it before it runs" §1c (2026-09-30, UX review
  against Zapier / n8n); decided in review
- **Supersedes** — the page header in [0118](./0118-save-test-turn-on.md); the *Map* section
  name in [0139](./0139-feed-map-is-a-sequence.md); the *Pipeline on* / *Pipeline paused*
  wording and the grant clause in [0151](./0151-on-says-when-it-checks.md); *Last poll
  error* in [0120](./0120-feed-map-chrome-after-wells.md)
- **Extends** — [0157](./0157-the-section-is-auto-publish.md), which shipped §1c's nav and list
  header rows

## Context

The feed map page named its machinery. The header said *Feed map* and told the author the
procedure (*Save paused, Run test, then Turn on*). The last section was *Map*. The status line
said *Pipeline on*, *Last poll error*, *Automation grant is still active*. An author knows
none of those words; they want to know where posts come from, where they go, and whether
anything is happening.

0151 was decided a day after the spec and kept *Pipeline on* while adding how often the feed
is checked. Its information stays; only the words change.

## Decision

| Where | Becomes |
| --- | --- |
| Header title | *From {channel title}*; until a sample names the channel, *From {feed host}*; with no feed, *From a feed* |
| Header description | *New items [that pass When] become posts in {publication}.* While off, add *Nothing publishes until you turn it on.* With no publication, *…in the publication you choose.* |
| Last section | *How each post is filled in* |
| While on | *On since {date}. Checks the feed every {n} minutes; last checked at {time}. A new item appears in Runs after the next check.* (0151's clauses, unchanged) |
| After Pause | *Paused. Items that appear in the feed while paused will not be published. Publish automation stays connected.* |
| A check failed | *Couldn’t read the feed at {time}: {error}*. `{time}` is `lastPolledAt`, which a failed check stamps. |

Elsewhere on the page, *pipeline* leaves the copy too: *Loaded the saved settings.*, *Sign in to
billing to turn this on.*, *Auto-publish is paused for this wallet.*, *{field}: … can’t be
saved yet.*

- The channel title is read from the feed at Load sample and is not stored. A saved map
  opened fresh shows the host until a sample loads. No guessed title (principle 3).
- *Publish automation stays connected* replaces *Automation grant is still active*. The fact
  stays because Pause does not revoke what the wallet signed; the app already says *Publish
  automation* for that.
- "Pipeline" stays in code and the API. Principle 4's verbs are unchanged.

## Alternatives

- **The spec's bare *Paused.*** Refused: 0151 added the missed-items sentence after the spec
  was written, for a reason (0149). Losing it would bring the silent drop back.
- **Store the channel title on the pipeline.** Not now: it's a schema change for a header. The
  host is observable and honest.

## Consequences

- `feedMapTitle`, `feedMapDescription`, `lastErrorFact` and `PAUSED_FACT` in
  `feedMapFirstPublish.ts` own the copy.
- A premium lapse writes `lastError` without a check, so it reads *Couldn’t read the feed
  at {last check}: Premium lapsed; polling skipped*. Worth its own fact if it comes up.
