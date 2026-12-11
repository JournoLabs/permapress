# 0253 — A history row is a Publish, named by its date

- **Status** — Accepted; grouping by identical `at` **superseded by [0257](./0257-the-record-as-read-from-real-posts.md)**
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review of `prototype/record-panel-study`
- **Supersedes** — the `/{publication}/{post}/v/{uid}` route in [0045](./0045-the-colophon.md); the
  *version permalinks* consequence of [0211](./0211-a-pin-is-a-version-and-a-time.md)
- **Extends** — [0211](./0211-a-pin-is-a-version-and-a-time.md)

## Context

0045 and schema gaps assumed one history entry per version uid. `patch` is the default Publish and
attests onto the current version under the same uid, so a post edited ten times with **Publish
updates** may have one version uid. Query's default changelog granularity, `'version'`, diffs one
snapshot per version uid and would show that post as never changed.

A row numbered *Version 3* would also collide with the Version attestation: two rows can share one.

## Decision

**A history row is one Publish. Rows come from `getSeed(uid, { include: 'changelog', changelog: {
granularity: 'property' } })`, grouped by attestation time.**

- **Grouping.** Property entries with the same `at` are one Publish. A Publish that attested a new
  Version with no changed property still gets a row.
- **Names.** A row is named by its date. Rows are never numbered, and *Version* is kept for the
  attestation. Two Publishes on one day add the time.
- **A row's address is a version and a time:**
  `{post path}/v/{version trunc}-{at}` reads the post with `{ versionUid, asOf: at }`, and
  `…/changes` compares it with the row before.
- **A version page is the post's reading layout,** with one plain line above the title: *You are
  reading the version from {date}. The post has changed since.* and a link to the current version.
  That line is not a band after the prose.
- **Under a title,** the same routes apply and the masthead stays the title's. The row matching the
  Inclusion's pin reads *Shown here*.

## Alternatives

- **One row per version uid.** Rejected: it hides patches, which are most edits.
- **Change Publish to `new_version`.** Rejected in 0211, for the same reasons.
- **Number rows by Publish.** Rejected: *Version 3* reads as a third Version attestation.

## Consequences

- Schema gaps' *version list* changes: the host asks for `granularity: 'property'`, not the default.
- Query's property changelog has no entry for a Publish that attests a value equal to the one
  before; such a Publish has no row, unless a new Version gave it one.
- `/v/` pages are immutable under 0211's key, because they name a time.
- A property attestation revoked after a Publish drops out of its `asOf` read (0211), so an old page
  can differ from what was first attested. Its row comes from the same read.
- Open question 20 gets a partial answer: a reader on an older version is told. The title page
  showing a pinned version is still undecided.
