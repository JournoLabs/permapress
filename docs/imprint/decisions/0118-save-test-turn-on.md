# 0118 — The map is saved paused; Turn on starts the pipeline; Run test does not seal

- **Status** — Accepted; **“Save / Run test / Turn on” as a section in the page order** superseded by [0120](./0120-feed-map-chrome-after-wells.md) (verbs are the Map commit row; page stays four sections); the commit row's place **superseded by [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)** in the redesigned layout (the verbs sit in the page head)
- **Date** — 2026-09-19
- **Argued in** — feed map UX review (Zapier-like Save → test → on)
- **Supersedes** — [0109](./0109-feed-map-is-a-paper-tool.md)’s author-facing **Connect** as the sole `--press` fill and “Connecting starts the pipeline” page order verb; [0089](./0089-compose-elsewhere-rss-is-premium.md) / principle 55’s “Connecting the map is the commit” for author-facing verbs (the map commit is **Save**; going live is **Turn on**). [0110](./0110-feed-map-publication-is-a-name.md)’s “Connect waits for a seed uid” becomes **Save / Turn on wait for a seed uid**.
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md), [0089](./0089-compose-elsewhere-rss-is-premium.md)

## Context

Connect upserted the pipeline with `enabled: true` in one gesture. Authors could not
dry-run the map against a sample before sealing began. Automation platforms separate
configure, test, and enable. Pause already existed; the missing verbs were Save
(paused) and Run test (no seal).

## Decision

**Save stores the map paused. Run test applies it without sealing. Turn on starts the pipeline.**

| Verb | Behaviour | Chrome |
| --- | --- | --- |
| **Save** | Upsert feed URL + mapping document with **`enabled: false`**. May persist without publish automation enrolled. | Quiet outline |
| **Run test** | Apply map + resolve for the **current sample item**; write a Run with status **`Tested`** (or equivalent); show the would-be bag as facts and/or a guest. **Must not seal.** Failures are sentences. | Quiet outline |
| **Turn on** | Ensure publish automation is enrolled; set **`enabled: true`**. Fact: *Pipeline on · {date}*. | Sole `--press` fill |
| **Pause** | Set `enabled: false`. | Quiet |
| **Disconnect automation** | Unchanged (wallet grant; may pause all pipelines). | Quiet |

Section order: **Publication → Feed → Map → Runs**. Save / Run test / Turn on are the
commit row after the mapper — not a fifth section
([0120](./0120-feed-map-chrome-after-wells.md)).

Facts (not health colours), with those verbs: *Saved · paused*, *Pipeline on · …*,
*Last test · …*.

List and state copy: **On** / **Paused**, not Connected.

**Connect** retires as a feed-map verb. **Disconnect automation** lives under Runs,
not on the commit row ([0120](./0120-feed-map-chrome-after-wells.md)).

### Run test honesty

Prefer `POST …/pipelines/:uid/test` returning the would-be post bag + a `Tested` run
row so Runs history matches production resolve. Until that API exists, the host may
compose client-side from the sample (same resolve overlays as the mapper) and state
that the test was local — but the product contract is a non-seal server test.

## Alternatives

Keep Connect as auto-on — refused; no confidence step before seals.
Run test seals a draft — refused; seals are forever; principle 3.
Turn on as outline and Save as `--press` — refused; going live is the irreversible
automation start; Save is reversible pause.

## Consequences

- Principles 55, 57, 58 rewritten for Save / Turn on.
- `FeedMapPage` and Feeds list copy On/Paused.
- Ingest honors `enabled: false` after Save; only Turn on polls and seals.
- `upsertFeedPipeline(..., { enabled: false })` on Save; `{ enabled: true }` on Turn on.
