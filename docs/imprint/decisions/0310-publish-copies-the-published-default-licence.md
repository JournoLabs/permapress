# 0310 — A Publish copies the publication's default licence as published, not as edited

- **Status** — Accepted
- **Date** — 2026-12-02
- **Argued in** — no study — raised while planning the Licensing milestone, accepted with the plan
- **Supersedes** — —
- **Extends** — [0271](./0271-the-publication-holds-the-default-licence.md),
  [0287](./0287-a-licence-offer-governs-from-its-content-time.md)

## Context

0271 has each Publish copy the post's own licence, else its publication's default. It doesn't say
which default: the one saved in publication manage, or the one the publication last published.
They differ whenever an author changes the Record section and hasn't published the publication yet.

Auto-publish runs in `feed-publish` on the server. It never sees the app's unpublished edits; the
only default it can read is the attested `Publication.defaultLicense`. If a hand Publish used the
saved default and Auto-publish the attested one, two posts in one title published minutes apart
could carry different licences, and a second device would resolve a third answer from its own
local edits.

## Decision

**Every Publish, by hand or by Auto-publish, copies the publication's `defaultLicense` as its
newest published version holds it, read through `@seedprotocol/query` when the run starts.**

- **Changing the default is an unpublished change to the publication**, like its name or banner. It
  reaches posts once the publication is published.
- **Post Details names the default in force:** *CC BY 4.0 · from the publication*. While the
  publication has an unpublished default, the Record section shows it as a pending change, as it
  shows any other.
- **A publication never published, or one whose published version has no `defaultLicense`, gives
  All rights reserved**, as 0271 says for a default never set.
- **If the read fails, the run fails at its first step** and is retried like any other failed run.
  It doesn't fall back to the saved default or to All rights reserved, because either could
  attest a licence the author didn't choose.

## Alternatives

- **Hand Publish uses the saved default, Auto-publish the published one.** Rejected: posts in one
  title diverge, and the result depends on which device publishes.
- **Django keeps a copy of the default on the pipeline, sent by the app on save.** Rejected: a
  second copy that drifts, and a default changed by another Seed client never reaches it.
- **Publishing the default by itself, outside the publication's Publish.** Rejected: it would be
  the one Record field that skips the pending diff.

## Consequences

- `Publication` gains `defaultLicense` (text, an SPDX id) in `packages/app/seedSchema.json`; the SDK
  accepted the name on 2026-11-07 ([schema-gaps](../schema-gaps.md#a-publications-default-licence)).
- `feed-publish` in `permapress-api` reads the publication's head through `@seedprotocol/query`
  before each run.
- A Publish run makes one more read at its start, beside the `getLicense` read 0287 already needs.
