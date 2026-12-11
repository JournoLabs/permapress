# 0053 — The wordmark is the drawn PermaPress logotype, and it is type

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 11 §12
- **Supersedes** — —

## Context

Five studies (06 §09, 07 §09, 08 §10, 09 §10, 10 §13) used a 9px square and the word set in Inter as
a placeholder. Study 10 is where that became load-bearing: the footer of every published page is the
platform's only appearance on a stranger's screen. Study 03 suggested the wordmark might borrow the
seal's octagon ([0006](./0006-seal-not-check.md)).

The mark has been drawn. It is a typographic logotype, not a seal.

## Decision

The wordmark is the file at `packages/app/src/assets/img/wordmark.png` — **PermaPress** in a geometric
sans, PascalCase, ink on a transparent ground, 3000 × 759. **No icon. No octagon.** The canvas is
padded; the letters sit in a 2468 × 304 box. Display sizes below are of the letterforms, not the
file.

Sizes:

- **15px** tall in the app chrome (study 06's wordmark slot)
- **13px** tall in the footer of every public post and publication page

Always ink on paper. Never recoloured to `--seal`, never to a publication accent, never used as a
button. An inverted drawing is required the day dark mode ships; that is the same letters, not a
second mark.

**The wordmark is type. The seal is a fact. They are not the same mark and they do not share a
drawing.** Putting the octagon on the platform's name would attest PermaPress, which is the one
entity on a published page that is not making a claim about the record.

## Alternatives

- **Borrow the octagon**, as 0006 floated. Declined: it collapses the only colour in the system that
  means "you can check this yourself" onto the renderer.
- **Keep the 9px square** until a designer draws an icon lockup. Declined: the file exists, and the
  published footer was waiting on it.

## Consequences

- Every study mock that still shows the square is stale as a specimen, not as an argument.
- [0006](./0006-seal-not-check.md) is not superseded. Its suggestion about the wordmark is.
- Open question #1 in [`open-questions.md`](../open-questions.md) is closed.
