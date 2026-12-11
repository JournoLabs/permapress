# 0045 — The colophon, and the dateline as attestation timestamp

- **Status** — Accepted; the “reads *Sealed*, not *Published*” sentence is **superseded by [0085](./0085-publish-unpublish.md)**; the always-on wash colophon is **superseded by [0094](./0094-record-is-asked-for.md)**; the “dateline is the attestation timestamp” sentence is **superseded by [0108](./0108-date-published-is-author-dateline.md)**; the four-row ceiling is **superseded by [0252](./0252-the-record-panel-is-one-timeline.md)**; the `/v/{uid}` route by [0253](./0253-a-history-row-is-a-publish.md)
- **Argued in** — study 10 §07
- **Supersedes** — —

## Context

A published post is backed by evidence a reader can check: an attestation uid, an Arweave transaction,
a version history, a timestamp nobody can edit. All of it is currently invisible on the public page,
and the obvious way to surface it — a panel of labelled hex strings — turns a journalism page into a
block explorer.

## Decision

A colophon after the last sentence, on `--wash` above a `--rule` hairline. **A prose sentence leads;
the hashes follow at 11.5px in `--ink-3`.** Four rows maximum: sealed date, Arweave transaction,
attestation, earlier versions.

**The dateline is not a field an author typed. It's the attestation timestamp — the one date on the
page nobody, including us, can edit.** Which is why a published post reads *Sealed*, not *Published*.

The version list is the most valuable part: **on every other platform an edit is silent, and here it
can't be.** Each row links to that version *rendered*, at `/{publication}/{post}/v/{uid}`, not to a
block explorer — [0049](./0049-pull-revalidation.md)'s cache key makes those pages free.

## Consequences

- **`--wash` here is the single exception to the rule that a reading surface is never tinted.** It is
  permitted because the colophon begins after the prose ends and is marking a boundary rather than
  holding an article.
- **Four rows is a ceiling, not a target.** Four labelled rows of hex is one decision away from
  looking like an explorer, which is the aesthetic this whole theme exists to avoid. If it grows a
  fifth, cut one. This is why the renderer is named in the closing prose rather than added as a row —
  see [0046](./0046-typesetting-not-in-the-record.md).
- The version list needs a read path that doesn't exist. See [`schema-gaps.md`](../schema-gaps.md).
