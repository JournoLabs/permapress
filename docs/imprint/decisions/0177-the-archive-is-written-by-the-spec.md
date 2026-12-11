# 0177 — The archive is written and read by the HTML spec's parser; Auto-publish writes it in feed-ingest

- **Status** — Accepted; the Consequences note that the SDK drops a `pre`'s leading newline is **superseded by [0292](./0292-feature-is-a-property-reference.md)** (the SDK splices now)
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (making permapress-api write the 0174 archive)
- **Supersedes** — 0174's Consequences bullet *“Parity first. `assembleStoredHtml` must not switch
  to `assembleArchive` until `derive_assemble.py` writes the same bytes”*: the server no longer
  writes HTML
- **Extends** — [0174](./0174-html-is-an-h-entry.md), [0127](./0127-assemble-writes-named-blocks.md),
  [0119](./0119-html-is-archival-at-ingest.md)

## Context

0174 stores the body in `e-content` and reads it back out. That is only safe if nothing in the
body can close `e-content` or the `article`, for any reader. 0174 normalized the body with
linkedom. Two things went wrong when the server had to do the same:

- **linkedom's parser is not the spec's.** htmlparser2 closes elements implicitly in different
  places than browsers do. Under it, a generated body
  (`<li class="e-content"><li class="h-entry">x</li></li></article>…`) closed the wrapper: the
  second `<li>` closes the first, the stray `</li>` then matches an outer one, and the body's own
  `</article>` ends ours. Everything after it fell out of `e-content`.
- **Python cannot reproduce linkedom's bytes.** linkedom rewrites ordinary feed HTML
  (`&nbsp;` → `&#160;`, `&amp;` in an `href` → `&`), and permapress-api has no HTML parser at all.

A byte-preserving balancer, implemented twice, was tried and abandoned. Getting it right means
modelling two tree builders (implicit closes, adoption agency, table foster-parenting, foreign
content), and keeping both versions identical.

## Decision

**1. The spec's parser decides what a body means; we store what it built.** `normalizeFragment`
parses the body with parse5 as the children of a `<div>` (scripting on), serializes it, and
repeats until the output no longer changes (at most eight passes; real bodies settle in one or
two). The result is trimmed of HTML whitespace only. At that fixed point, a reader that follows
the spec builds exactly the tree we wrote. Three adjustments make the fixed point exist:

| Adjustment | Why |
| --- | --- |
| `plaintext` becomes `pre` | `plaintext` swallows everything after it, our closing tags included |
| `noscript` is dropped | its content is text to a reader with scripting and markup to one without |
| a newline is restored at the start of `pre` / `textarea` / `listing` | the parser eats one; parse5's serializer does not write it back |

**2. Reading uses the same parser.** `extractBody` parses with parse5: as a whole document when
the input begins with a doctype or `<html>`, otherwise as children of a `<div>`. For an archive
`assembleArchive` wrote, it returns the stored body byte for byte. That holds whether the archive
is read as a fragment, as a page with a doctype, or bare in quirks mode, as `arweave.net`
serves it. linkedom stays for `sanitizeHtml` and `stripLeadingHead`, not for the archive.

**3. One implementation writes every archive.** permapress-api's Python decides *what* the
archive says: the blocks, title, summary, byline names, date, feature URL and body
(`archive_input`, mirroring `assembleStoredHtml`'s `archiveInput`). It posts that to
feed-ingest's `POST /archive`. That endpoint runs `services/feed-ingest/src/archive.generated.js`,
a bundle of `packages/imprint/src/archive.ts` written by `scripts/gen-derive-assemble-parity.ts`.

- `--check` fails when the bundle or the parity fixture is stale.
- Both sides pin parse5 to the same exact version (8.0.1), checked by the same script; the
  serializer's output is part of the bytes.
- The fixture carries each case's `archiveInput`, checked by pytest, and the HTML it must become,
  checked by the sidecar's `node --test` over 100+ generated bodies, so Bun and Node agree too.

## Alternatives

- **Keep linkedom.** Refused: it is not the parser our readers use, and it let a body escape.
- **A byte-preserving balancer in TypeScript and Python.** Refused after trying it: correct only
  with a model of both parsers' tree builders. Each fix exposed a further case.
- **Port to Python with html5lib.** Refused: a new dependency with no release since 2020, so it
  may diverge from parse5 on newer HTML, plus a second serializer to keep identical.
- **Move all of derive/assemble into feed-ingest.** Not now. Python's block selection is small,
  feeds the held gate (`missing_required`), and is already pinned by the fixture. Only the part
  that must be byte-identical moved.

## Consequences

- **The stored body is the parser's form, not the source bytes.** `<br />` → `<br>`, `<UL>` →
  `<ul>`, implied `<tbody>` written out, misnested tags resolved as a browser resolves them. The
  meaning is unchanged; the bytes are what any reader would rebuild. `noscript` content is lost.
  Lazy-load plugins sometimes keep the only real `<img>` there.
- Auto-publish makes one more internal call per assembled item. A feed-ingest outage already
  fails `/apply`, so no new failure mode.
- 0174's open item about the SDK is now tested. When the SDK swaps a `data:` image (parse5
  `parseFragment` + `serialize`), the archive comes through unchanged, except that a `pre` /
  `textarea` / `listing` starting with a newline loses that newline, because parse5's serializer
  doesn't keep it. The body never leaves `e-content`. Worth raising with the Seed SDK.
- Editing `archive.ts` now means running `bun scripts/gen-derive-assemble-parity.ts` and
  committing the bundle and fixture in permapress-api alongside.
- Page's `typesetArchiveHead` marks h-entry head blocks by class, and the `<header>` as `group`,
  which settles 0154's dek-versus-byline ambiguity for archives we write.
