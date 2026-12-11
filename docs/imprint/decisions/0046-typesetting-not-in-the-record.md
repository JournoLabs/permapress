# 0046 — The typesetting is not part of the record, and the colophon says so

- **Status** — Accepted
- **Argued in** — study 10 §07
- **Supersedes** — the colophon's original closing sentence

## Context

The colophon's closing line originally read:

> This page is a copy, served for speed. The permanent one is on Arweave and will still resolve if
> permapress.xyz doesn't.

**That sentence is false.** What's on Arweave is an unstyled HTML fragment. There is no permanent
*page* there unless one is deliberately put there, and if the renderer stays server-side — which
[0049](./0049-pull-revalidation.md) concludes it should — the theme never reaches the permaweb at all.

## Decision

The colophon names the renderer, the way a colophon in a printed book names the compositor:

> Typeset by Imprint 1.0 from the record above. The words are permanent; this setting of them isn't.
> The record itself will still resolve if permapress.xyz doesn't.

**A colophon that implies otherwise is the one lie a colophon may never tell.**

This is a more defensible position than it first looks, and it's how a newspaper archive already
works: the reporting survives, the layout is of its period.

## Consequences

- **Two readers opening the same sealed post a year apart may legitimately see different typography**,
  because the record didn't change but the renderer did. Naming the version is what makes that
  difference legible instead of suspicious. It is also why the theme version is part of the render
  cache key.
- The renderer is named in the closing prose rather than as a fifth colophon row, because
  [0045](./0045-the-colophon.md) caps the table at four.
- **The alternative remains open and is not exclusive.** Emitting a second output from the same
  templates — one self-contained HTML file, CSS inlined, font subset embedded, images pointing at
  their own transactions, uploaded beside the content and resolvable at `arweave.net/{txId}` or under
  an ArNS name — would make the older sentence true and it could come back. That is a real feature
  with a real cost and it should be decided on its own merits. See
  [`open-questions.md`](../open-questions.md).
- **Until that exists, the colophon may not claim it.**
