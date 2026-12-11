# 0002 — Post rows use a locked slot with a true fallback

- **Status** — Accepted
- **Argued in** — study 01 §02, §03
- **Supersedes** — —

## Context

Post lists contain a mix: some posts have a feature image, most don't. The usual solutions are to let
the row collapse when there's no image, or to fill the gap with something generated — a gradient, a
pattern derived from the title, a colour from a hash.

Collapsing means the text origin moves down the list, so the eye can't scan a column. Generating means
the most visually prominent element in the row is the only element in it that isn't true.

## Decision

**The slot is always present and always the same size.** When there's no photograph it shows a
different true thing: the publication mark, or two initials. Never a fabricated image.

Reader-facing lists take a different treatment — stacked inset media, because a reader row is a card
rather than a scan target. See [0003](./README.md).

## Consequences

- **Media may change a row's height. It may never change where the text starts or how wide the text
  runs.** This generalises well beyond lists: study 10 §05 applies the same rule to the article page,
  where a post with a feature image and a post without begin identically and stay identical for 400px.
- Scales down to 40px and up to a banner — with one exception. At banner size there is no true
  fallback available, which is why an empty identity banner is `--wash` and a hairline rather than a
  generated pattern. See [0036](./README.md).
