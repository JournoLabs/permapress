# 0175 — Post html is sanitized last, against one allowlist, on server and browser alike

- **Status** — Accepted
- **Date** — 2026-10-08
- **Argued in** — no study — decided in review (security bug: `sanitizeHtml` was a no-op)
- **Supersedes** — the order in [0093](./0093-compositor-owns-the-head.md)’s consequence “Public post render sanitizes, then strips the leading head prefix, then typesets”
- **Extends** — [0119](./0119-html-is-archival-at-ingest.md), [0174](./0174-html-is-an-h-entry.md)

## Context

Stored `html` is archival ([0119](./0119-html-is-archival-at-ingest.md)) and any Seed client can
seal a Post, so the public host renders html nobody here vetted. Render-time sanitize is the only
guarantee, and it was not running: `sanitizeHtml` bound DOMPurify to a linkedom window, DOMPurify
reported itself unsupported, and `sanitize()` returned its input. Every public post page was a
stored-XSS sink through `PostArticle`’s `dangerouslySetInnerHTML`.

DOMPurify needs a real DOM. Its README supports jsdom and calls happy-dom unsafe. jsdom pulls
undici, which @vercel/nft does not pack under Bun, so post pages 404 on Vercel Node.

## Decision

**One allowlist** (`packages/imprint/src/sanitizePolicy.ts`), enforced by two engines:

- **Server** (SSR, Bun, Node): `sanitize-html` on htmlparser2. No DOM.
- **Browser**: DOMPurify bound to the real `window`.

`@permapress/imprint` picks the engine by the `browser` export condition (`#sanitize`).

**Sanitize is the last step before typesetting.** Render is strip leading head (0093) → sanitize →
typeset. Nothing re-serializes html after the sanitizer has run.

What survives:

- HTML5 sectioning and text tags, lists, tables, `figure`/`picture`/`img`, `details`.
- `class`, `itemprop`, `itemscope`, `itemtype`, `datetime`, `href`, `src`, `srcset`, `alt` and the
  table/list attributes. `h-entry` / `e-content` survive ([0174](./0174-html-is-an-h-entry.md)).
- URLs: relative, `http`, `https`, `mailto`, `tel`. `data:` on `img` only.
- `id`, rewritten to `user-content-{id}`, with same-page `href="#x"` rewritten to match, so
  footnotes work and post markup cannot clobber page globals.

What does not: `script`, `style` (element and attribute), every `on*` attribute, `iframe`, `object`,
`embed`, forms, `svg`, `math`, `template`, `data-*`. Dropped elements take their contents with them
where the contents would otherwise surface as text (script, style, iframe, svg, …).

## Alternatives

- **DOMPurify + happy-dom on the server.** Works on Vercel, but DOMPurify’s own docs say it “will
  likely lead to XSS”.
- **DOMPurify + jsdom.** The supported pairing, and what the regression test uses. Lost on
  packaging: undici breaks the Vercel function.
- **`sanitize-html` in the browser too.** One engine, but it ships postcss to the SPA, and the
  browser already has the DOM DOMPurify is built for.
- **Sanitize first, then strip (0093’s order).** `stripLeadingHead` re-parses and re-serializes
  through linkedom. A parser round-trip after the sanitizer is where mutation XSS lives.
- **Drop `id`.** Simplest anti-clobbering, but breaks every imported footnote.

## Consequences

- Embeds (YouTube, Twitter, CodePen iframes) do not render on the public page. The bytes are still in
  the record. Bringing embeds back is a new decision with an origin allowlist, not a tag added to the
  list.
- Inline `style` from source html is gone. Typesetting is Imprint’s job anyway
  ([0046](./0046-typesetting-not-in-the-record.md)).
- Fragment links into post bodies must use the `user-content-` prefix.
- The feed-map preview’s HTML view (0115/0119) shows html after this sanitizer, which can be less
  than the bytes actually sealed.
- `stripLeadingHead` is not a sanitizer and is now fed untrusted html; it must never execute or
  fetch anything.
- `bun run test:sanitize-html` runs the attack list against all three paths (public export, server,
  browser via jsdom) under Bun and Node. A change to the allowlist changes both engines or neither.
