# 0258 — Earlier versions is an attested property, and a hidden history still says the post changed

- **Status** — Accepted
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review of [0255](./0255-earlier-versions-is-a-host-setting.md)
- **Supersedes** — [0255](./0255-earlier-versions-is-a-host-setting.md)'s storage, its *takes effect
  at once* and its toast with Undo
- **Extends** — [0253](./0253-a-history-row-is-a-publish.md), [0085](./0085-publish-unpublish.md)

## Context

0255 proposed storing the setting on `permapress-api`. Post pages don't read that API, so it would
have been their first dependency on it, a new input to the cached HTML, and a gap between the
author's choice and what a cached page shows. An attested property needs none of those: the site
already reads the post, and any other host can read the same value.

## Decision

**`Post` and `Publication` gain `earlierVersions`, a text property.**

- **Values:** `shown` and `hidden`. A Post may also hold `inherit`. Any other value, or none, falls
  through: the post's word, then the title's, then shown.
- **Where:** an *Earlier versions* select in post Details and on the title's manage page, saved like
  any field.
- **It takes effect at the next Publish.** Publish is the commit (principle 45), so there is no
  toast and no Undo. The field's hint says when. Until then the field's unpublished-change dot marks it.
- **The title's value applies to posts under that title's path.** A post at `/posts/…` reads only
  its own.
- **Hidden means** one history row, no *What changed* or *Read this version*, and every `/v/` page
  404s on this host.
- **Hidden keeps** the Seed, the current Publish's proofs and one line: *Changed {n} times since
  {date}. Those versions are not shown on this site. Their attestations stay public.* A post that
  never changed prints no such line.
- **Choosing is itself a row.** The Publish that changes the setting reads *Changed the earlier
  versions setting* and is not counted in *n*.
- **The value is read from the head,** never `asOf`: an old version can't reopen itself.

**Link targets are part of a paragraph's identity in the diff.** A block is compared with
`(link: {href})` after each link's words, so a swapped target shows as a change with the address
marked. A paragraph that didn't change prints its words alone.

## Alternatives

- **Off-chain on `permapress-api` (0255).** Rejected in Context.
- **Boolean property.** The schema has no boolean, and a post needs a third state to follow its
  title.
- **Attest the change alone, from the field.** Rejected: a second commit path beside Publish, and
  Publish would then carry pending edits the author didn't mean to send.
- **Leave the setting out of history.** Rejected: it is an attestation, and a panel of proofs that
  skips one isn't a record.

## Consequences

- Schema v6. `services/feed-publish/seedSchema.json` in `permapress-api` must be kept identical.
- `string earlier_versions` is a new EAS schema, two owner transactions the first time a wallet
  needs it. Turn on registers every Post schema, so the next Turn on includes it. No feed map
  targets the property.
- 0243's planned `wordCount` also wanted schema v6. Whichever lands second takes v7.
- A cached page follows the setting after up to its `s-maxage` plus one stale serve, like any other
  new attestation (AGENTS.md).
- Hiding is a display choice. Text an author needs gone is still on Arweave, and the panel says so.
- A title that hides versions affects only its own path, and an author's `shown` overrides it.
