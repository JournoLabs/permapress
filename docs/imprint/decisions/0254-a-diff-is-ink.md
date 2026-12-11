# 0254 — A diff is ink: signs, strikethrough and a grey band, on its own page

- **Status** — Accepted; *Show the whole post* **superseded by [0257](./0257-the-record-as-read-from-real-posts.md)**
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review of `prototype/record-panel-study`
- **Supersedes** — —
- **Extends** — [0181](./0181-a-highlight-is-a-grey-band.md), [0253](./0253-a-history-row-is-a-publish.md)

## Context

The request was a git-style diff. Git's colours are unavailable: red means no copy exists anywhere
else (principle 10), and there is no publish green (principle 12). `--ok` and `--fail` are status
only. The panel is also too narrow for a side-by-side comparison, and a published page never tabs.

## Decision

***What changed* opens `…/changes`, a page in the host's reading column. It is paper throughout.**

- **A changed paragraph is two rows,** as in a unified diff: `−` with the old text, `+` with the new.
- **Within a row,** a removed word is `--ink-3` with a 2px strikethrough. An added word is `--ink`,
  weight 600, on a `--field` band with a 2px `--ink` underline. The sign and the mark both carry the
  meaning, so colour is never the only marker.
- **Changed fields come first,** labelled (*Title*, *Summary*). An image names what changed; it does
  not draw two images side by side in v1.
- **Unchanged paragraphs fold** to *One paragraph unchanged*. *Show the whole post* opens them in
  place.
- **The head of the page** prints the date, the date compared with, and the words added and removed.
- **The foot is *Check both sides*:** the Arweave transaction of each body.
- **The diff is computed by the host** from the two stored `html` fields, by paragraph and then by
  word, on the sanitized text. It is typesetting and is never stored.

## Alternatives

- **Red and green at low tint.** Rejected by principles 10 and 12.
- **Tinted rows.** Rejected: this page holds journalism (principle 06).
- **The diff in the panel (direction B widened it).** Rejected: it is the longest thing the record
  has, and a page has an address a reader can send.
- **Side by side.** Rejected for v1: it needs a view switch and fails on a phone.

## Consequences

- Each `/changes` page fetches two bodies from Arweave. Its result can't change, so it caches under
  the immutable key.
- A text diff shows a change of markup only when the words change. A swapped link target with the
  same words shows nothing, so link changes need a rule before the diff ships.
- `--field` behind weight-600 `--ink` needs a contrast check against the audit in principle 51.
