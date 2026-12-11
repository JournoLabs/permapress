# 0210 — A page you visit, not read, is a Site. Its card says *Visit ↗* and its copy is a link only

- **Status** — Accepted
- **Date** — 2026-10-17
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0197](./0197-portfolio-work-is-added-from-one-field.md), [0198](./0198-one-card-anatomy-for-every-kind.md)
  (adds a row; narrows Article's *Detected from*), [0199](./0199-every-clip-keeps-a-dated-copy.md),
  [0200](./0200-a-portfolio-is-named-sections.md)

## Context

0198's kinds cover what writers publish: articles, photographs, videos, episodes, PDFs and posts.
Anything `text/html` that isn't a known player is an Article. A developer adding the app they built,
or a writer adding the newsletter site or tool they run, gets an Article card: an outlet that repeats
the title, an empty date, and *Read ↗*. All three are wrong for a product's home page.

Two words were proposed for a new kind. **Project** names what the work means to its author, which
the probe can't detect (0197 says the kind is detected, never chosen), and it says nothing about what
the card's action does. LinkedIn, Read.cv and Behance use it as the heading over a group of items,
and 0200 already gives the author that: a section can be called *Projects*. **Link** describes every
clip with a URL, so it tells a reader nothing; 0205 renamed `Link` to `PortfolioClip` for the same
reason.

What the probe can observe is whether a page is meant to be read or visited. permapress.xyz, fetched
on 2026-10-17, sends `og:type` `website`, no `article:published_time` and no JSON-LD date, an
`og:site_name` equal to the first half of its `og:title`, a 2400 × 1260 `og:image`, an
apple-touch-icon and a web manifest.

## Decision

**A new stored kind, `site`, printed *Site*. It is detected, never chosen, and its card keeps 0198's
anatomy.**

| Kind | Detected from | Media slot | Facts | The one action |
| --- | --- | --- | --- | --- |
| Site | `text/html` that isn't a known player, isn't a post URL pattern, and reads as a page to visit (below) | Saved `og:image`; else the site's own icon, contained in a square; else two initials | Host · role · date | *Visit ↗* (the original) |

**Detection.** A page is a Site when it has no published date (`article:published_time`, a JSON-LD
`datePublished`, or a `<time>` in the main content) and either:

- `og:type` is present and isn't `article`, or
- JSON-LD names it a `WebSite`, `WebApplication`, `SoftwareApplication`, `MobileApplication` or
  `Product`, or
- the URL is a host's root, with no path beyond `/` and no query.

Everything else that 0198 called an Article stays an Article, including a page with no signals at
all. A published date always means Article: an essay on a product's own blog is still an article.
A misdetection is fixed with the sheet's Kind field (0198, [0202](./0202-an-item-opens-in-one-sheet.md)),
which gains *Site*.

**What is fetched.**

- **Title.** `og:title`, then `<title>`, as 0197 says. When the part before the first ` — `, ` – `,
  ` | ` or ` - ` matches `og:site_name` (trimmed, case-insensitive), the title is that part
  alone: *PermaPress — Publishing tools for the new internet* becomes *PermaPress*. The rest is
  dropped. It is not copied into Note, which is only ever the author's words (0197).
- **Outlet** stores the host without `www.`, never `og:site_name`, which on a site's own page is
  usually the title again.
- **Date published** is left empty. A site has no date the product can observe; `Last-Modified`,
  copyright years and sitemap dates are not used (principle 14). The author may enter one, such as
  a launch year, and the facts line prints it.
- **Image.** `og:image`, saved with the clip as for every kind (principle 25). When there is none,
  the largest square icon the page names (manifest icon, then apple-touch-icon) is saved instead and
  drawn contained in the square slot at 16px radius (principle 03). A favicon under 64px is not
  used; the slot falls back to initials (0002).

**Saved copy: a link only.** A Site is like a YouTube video under 0199: the probe saves no
extracted HTML. Article extraction on a product's home page keeps navigation and marketing blocks,
and a copy of a page that changes every release is not the clip.

- The row and sheet say *Link only*, and *Take again* is not offered.
- The author may drop a screenshot or PDF onto the item. It becomes the copy, through the file path
  0199 gives a page that is gone, and the row says *File kept*. The card then says
  *Copy saved {date}* as for any clip with a copy.
- No screenshot is taken automatically.

**The kind word is not the author's meaning.** A developer who wants their apps under *Projects*
names the section *Projects* (0200). The card inside it still says *Site*.

## Alternatives

- **Project as the kind.** Refused: it can't be detected, its action is unclear, and it collides with
  a section name. See Context.
- **Link as the kind, with a generic render from whatever metadata the page has.** Refused as a
  name; the generic render is what `page` already does. The problem was the Article word, facts and
  action on pages that aren't articles.
- **App, from App Store, Google Play and Chrome Web Store URL patterns,** printed *App* with
  *View on {store} ↗*. Not refused, not decided: until authors paste store links, it is one more
  media-slot branch to keep. Store pages arrive as Sites meanwhile.
- **An author-written kind word** (a free-text label beside Kind). Refused: a reader can't tell the
  author's word from the product's in the same position, and the section name already carries the
  author's grouping.
- **An automatic screenshot at Publish as the copy.** Not refused, not decided: it is the dated
  record a product page could keep, but it needs a headless browser in the probe and a rule for what
  viewport is "the page". It belongs in its own record.
- **Extracting the home page as for an article.** Refused: see *Saved copy*.

## Consequences

- `PortfolioKind` in `packages/imprint/src/portfolio.ts` and `PORTFOLIO_KINDS` in
  `packages/app/src/helpers/portfolioWork.ts` gain `site` / *Site*. `kind` is Text, so the schema
  does not change.
- `portfolioClipFacts` gains a `site` case (host · role · date). The public card's action and
  facts change, so the theme version in the render key moves
  ([0136](./0136-render-key-includes-the-publication.md)).
- The portfolio probe in `permapress-api` returns `site` by the detection above, applies the title
  rule, and saves no copy for it. Its result type and `autoPublishApi.ts` gain the value.
- `PortfolioItemSheet` treats `site` as it treats `video`: no *Take again*, *Link only* as the
  state fact until a file is dropped.
- A client that doesn't know `site` reads it as `page` (`portfolioKind`'s fallback) and prints
  *Article*. Wrong, but harmless; nothing is lost from the record.
- Clips already published as `page` keep their kind. The probe doesn't re-run on them; the author
  changes Kind if they want the Site card.
