# 0264 — A preserved copy sits beside the record, and is offered only when it exists

- **Status** — Accepted; the panel and app wording wait on review of the click-through
- **Date** — 2026-10-31
- **Argued in** — no study — the *Record options* report, and review of the SDK's archive Phase 2.
  Click-through: `permapress-imprint-preserved-copy-app.html`
- **Supersedes** — —
- **Extends** — [0119](./0119-html-is-archival-at-ingest.md), [0174](./0174-html-is-an-h-entry.md),
  [0211](./0211-a-pin-is-a-version-and-a-time.md), [0252](./0252-the-record-panel-is-one-timeline.md),
  [0262](./0262-no-run-needs-its-dialog.md)

## Context

`@seedprotocol/archive` builds a BagIt package from a Version and anchors its hash on EAS. The SDK
asked whether that package replaces the sealed html as the record, and PermaPress replied that it
doesn't, promising a record. In this repo *archive* already names the `html` property (0177) and a
title's post list (0132), so the package needs its own word.

## Decision

- **The sealed html stays the record.** It keeps standing alone at `arweave.net/{tx}` with absolute
  URLs. The package is added beside it, holds the relative copy, and reuses existing transactions for
  `data/source/` and assets.
- **The anchor is a separate attestation on the Version.** A Publish never waits for it and can't fail
  because of it.
- **The word is *preserved copy*.** *Package* is for docs and code, like *Sealed*. The reader's action
  stays **Check this copy**.
- **A preserved copy hangs off a Publish row.** It covers one `at` (0257), which is the `asOf` it was
  built with, so a `patch` row has its own.
- **No anchor, no offer.** A row without one prints nothing about a preserved copy (principle 03).
- **The check reports each result on its own row, with no verdict.** A pass prints `--seal`. A failure
  is an ink sentence with a `--fail` icon (0240). *Not checked* is ink-3 and says why. No Bitcoin row
  until a proof exists.
- **The first real anchor goes on a throwaway post.** Real posts wait for the bump to a release whose
  reads leave anchors out.
- **Earlier versions stay hidden where the author hid them** (0258). Only the rows printed get a
  check.

## Alternatives

- **Point the panel's Body at the package.** Rejected: 0174's document is the record, and a package
  that failed to build would leave a post without one.
- **Print *pending* on a row with no anchor.** Rejected: the reader can't act on it, and on old posts
  it would never clear.
- **One overall result.** Rejected: the checks prove different things, and an outage isn't a failure.

## Consequences

- Publish rows need an anchor read, which is one more EAS read on a post page and no Arweave read.
- Hand publishes attest a second time from the author's browser. Who pays, and whether a smart-account
  wallet prompts, aren't settled.
- *Free* in the *Record options* report is withdrawn until Turbo is measured (principle 68).
- What this needs from the SDK is in "Reply to the SDK on archive Phase 2".
