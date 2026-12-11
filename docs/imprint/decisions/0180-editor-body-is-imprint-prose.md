# 0180 — The editor body is set in `imprint-prose`, and the editor writes no classes

- **Status** — Accepted
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (after [0179](./0179-post-preview-is-a-guest.md))
- **Supersedes** — —
- **Extends** — [0046](./0046-typesetting-not-in-the-record.md), [0089](./0089-compose-elsewhere-rss-is-premium.md),
  [0178](./0178-the-editor-edits-the-body.md), [0175](./0175-render-sanitizes-last-against-one-allowlist.md)

## Context

The post editor still wore the Novel starter's typesetting: Tailwind Typography (`prose`,
`prose-stone`, up to `prose-2xl` on wide screens), 48px of padding, stone greys, a blue selection
outline and a blue drop cursor. The public page sets the same words in `.imprint-prose` from
`@permapress/imprint`. The app already loads that stylesheet. So the author edited one setting and
published another, and the body did not start where the title starts (principle 01).

Two problems were not about looks:

- **The record carried app styling.** Each Tiptap node had `HTMLAttributes: { class }`, for example
  `border-l-4 border-stone-700` on a blockquote. Tiptap writes those into `getHTML()`, 0175's
  allowlist keeps `class`, and 0178 seals that html. Tailwind utilities for one app's editor were
  going into permanent Arweave bytes, which 0046 rules out.
- **Text colour could not be published.** The bubble menu offered Purple, Red, Yellow and Blue.
  That breaks principles 08 and 12, and 0175 strips `style`, so the colour disappeared on publish
  anyway.

`.imprint-prose` itself only set `p`, `h2`, `h3`, `a` and `img`. Lists, quotes, rules and code fell
through to Tailwind's reset, so public lists rendered without markers.

This is not an editor study (0089). Nothing here changes how the editor works.

## Decision

1. **`.imprint-prose` is the one body setting.** It gains `ul`/`ol`/`li`, `blockquote`/`cite`, `hr`,
   `code`/`pre`, `figure` and `figcaption`, at the post-page study's values. The public page and
   the editor both use it.
2. **The editor body is `imprint-prose` at PostArticle's measure (656px)** with no padding, so it
   starts under the title. `TipTap.tsx` no longer overrides the editor props with `prose` classes.
3. **The editor writes no classes into html.** Every `HTMLAttributes.class` is removed. Task-list
   layout moves to `prosemirror.css`, keyed on `data-type`.
4. **Editor chrome uses the tokens.** Placeholders are `--ink-3`. A selected node is `--ink` outline
   or `--wash` fill, and the drop cursor is `--ink`. Nothing in the editor is blue.
5. **No text colour control.** The colour selector is removed. The Color, TextStyle and Highlight
   extensions stay registered so existing content still loads; `<mark>` survives sanitizing and
   can still be applied by shortcut.

## Alternatives

- **Restyle the Tailwind `prose` classes to match.** Rejected: that is a second setting of the
  same words, and it drifts.
- **Strip classes at sanitize time.** Rejected for now: 0175's allowlist keeps `class` for
  imported markup. Not writing the classes in the first place is the smaller change.
- **Keep the colour picker on Imprint colours.** Rejected: the colours would still not survive
  publishing, and no Imprint colour has the job of tinting prose.

## Consequences

- Archives written after this carry no editor classes. Archives already sealed keep theirs. They
  are harmless unless a renderer happens to ship a matching utility class.
- Any change to `.imprint-prose` now changes the editor and every public page at once. That is the
  point, and it is also a cost.
- `<mark>` still uses the browser's yellow on the public page. Principle 12 has no warning yellow;
  what `mark` should look like is open.
- The editor still sets only the body. Title, dek, byline and masthead are drawn by the public page,
  and Preview (0179) is where the author sees them.
