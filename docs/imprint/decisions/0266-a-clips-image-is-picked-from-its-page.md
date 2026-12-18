# 0266 — A clip's image is picked from what its page offers. PermaPress draws no platform marks

- **Status** — Accepted; *PermaPress draws no platform marks* is **superseded by [0318](./0318-change-image-offers-platform-icons.md)**
- **Date** — 2026-11-02
- **Argued in** — no study — proposal and click-through `prototype/permapress-imprint-portfolio-marks-app.html`;
  decided in review
- **Supersedes** — the Article row's *else the outlet's mark* in [0198](./0198-one-card-anatomy-for-every-kind.md)'s
  media slot
- **Extends** — principles 02, 25; [0197](./0197-portfolio-work-is-added-from-one-field.md),
  [0198](./0198-one-card-anatomy-for-every-kind.md), [0202](./0202-an-item-opens-in-one-sheet.md),
  [0210](./0210-a-page-you-visit-is-a-site.md)

## Context

An author added their GitHub profile to a portfolio expecting GitHub's logo in the card, and got
initials. 0198 promised *the outlet's mark* as an Article's fallback, and nothing ever built it.

What the pages offer is not what authors expect. Fetched with a server's user agent on 2026-11-02:

- A GitHub profile's `og:image` is the person's avatar. GitHub's logo is on the same page as
  `<link rel="fluid-icon">`, 512 × 512, which 0210's icon search (manifest, then apple-touch-icon)
  does not read. The page also carries about 20 `<img>` tags: achievement badges and footer art.
- A GitHub repo's `og:image` is a 1200 × 600 card GitHub generates for the repo.
- A LinkedIn profile's `og:image` is the profile photo at 200 × 200.
- Medium sent no page at all.
- github.com's own `og:image` is a marketing banner, and its other images are stock avatars and
  feature screenshots.

Three answers were drawn in the click-through: a set of platform marks drawn by the renderer and
kept out of the record; the preview image always; and a picker of the images the page offers.

## Decision

**The item sheet's Image block gains *Change image*. It shows the images the clip's page offers,
and the author picks one. PermaPress draws no platform marks.**

- **Adding is unchanged.** Rows arrive with the probe's choice (0197, 0210): the `og:image`, else a
  Site's own icon, else initials. Nothing is asked while adding.
- **Candidates are fetched only when the author presses *Change image*.** A separate request, through
  the media proxy (principle 25), so adding a link costs what it costs today.
- **What is offered,** in this order, each with its source and size:
  1. every distinct `og:image`, `twitter:image` and JSON-LD `image`
  2. the page's icons: manifest, `apple-touch-icon` and `fluid-icon`, the largest square of each,
     64px or more (0210's floor)
  3. images in the page body at least 200px on the shorter side
  4. *No image*, which draws initials (0002)

  Duplicates of one URL at different sizes count once, and at most eight candidates are shown. One
  sentence under the strip says how many smaller images were skipped. `mask-icon` is not offered: it
  is a shape meant to be tinted, not an image.
- **The host's home page is searched only when the page offers nothing.** The candidate says
  *From {host}'s home page*. On a platform the home page is the platform's advertising, so it is
  never searched when the page has an image of its own.
- **The current image is marked in the strip.** When it is the probe's choice, its line says so.
- ***Upload your own*** sits under the strip and is the existing image upload.
- **A picked image is the clip's image.** It is saved with the clip and attested at Publish like any
  other (0198: *the image is ours*), a platform's logo included: choosing it was the author's
  decision. The candidates not picked are not kept.

## Alternatives

- **Platform marks drawn by the renderer, never attested.** A line drawing per known platform, in
  ink on wash, filling the slot when the page gives no image, and replacing the avatar on profile
  pages. Not refused; deferred to open question 43. It needs a set of marks kept current, a list of
  which hosts get one, and a theme-version change for every redraw. The picker reaches the logo
  wherever the page carries one, without that upkeep.
- **The preview image always, with no choice** (what shipped). Refused: on a profile it is the
  author's own photo, a repo's is a generated card, and there is no way to the logo.
- **A *Use the site default* checkbox per clip.** Refused: it needs marks to have a default, and it
  is a third image state to explain.
- **Fetching candidates while adding.** Refused: several image fetches per link for every author, to
  serve the few who open the picker.
- **Asking for the image while adding.** Refused: 0197's one field.
- **Searching the home page every time.** Refused: see the home-page rule above.

## Consequences

- `permapress-api` gains a candidates route beside the portfolio resolve route. It shares that
  route's fetcher and media proxy and returns, per candidate, the proxy path, the source
  (`og:image`, `twitter:image`, JSON-LD, manifest, `apple-touch-icon`, `fluid-icon`, body, home
  page) and width × height.
- The app's item sheet gains *Change image* and the strip. A pick writes the clip's image through
  the same path as the add run (`addPortfolioWorkRun`), and an icon pick sets width and height to its
  edge so the card contains it (`portfolioClipIsIcon`, 0210).
- `@permapress/reader` does not change: the card draws the clip's image, else initials. The Article
  row of 0198 reads *Saved `og:image`; else two initials*.
- The probe's default is still the preview image. A GitHub profile still arrives with the author's
  photo, and a repo with GitHub's generated card, until the author picks something else. The card
  shows whatever numbers GitHub printed on it when the link was added.
- A logo the author picks is drawn in that platform's colours. Some are blue, which principle 1
  keeps for the seal. If authors pick logos often, that clash is the trigger for question 43.
