# 0318 — *Change image* offers a platform's own black mark, saved as the clip's image

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review
- **Supersedes** — *PermaPress draws no platform marks* in
  [0266](./0266-a-clips-image-is-picked-from-its-page.md); closes
  [open question 43](../open-questions.md)
- **Extends** — [0266](./0266-a-clips-image-is-picked-from-its-page.md),
  [0210](./0210-a-page-you-visit-is-a-site.md)

## Context

0266 gave *Change image* the images a clip's page offers and deferred platform marks to question 43,
to be reopened if many links offer nothing to pick. LinkedIn is that case. Fetched on 2026-12-18, a
profile at `linkedin.com/in/…` answered HTTP 999 and a 1.5 KB bot wall to our fetcher's user agent,
to a desktop Chrome user agent and to `LinkedInBot`. It served the page only to
`facebookexternalhit`. That page's `og:image` is the member's 200 × 200 photo and its one icon is a
favicon under 0210's 64px floor, so a fetch that got through would still offer no LinkedIn logo. The
picker says *Couldn't read linkedin.com, so there's nothing to choose*, and the card draws initials.

We will not send another company's crawler user agent to get past this.

The first draft of this record took the icons from Tabler Icons (MIT), rendered in `--ink`. Reading
the platforms' brand guidelines on 2026-12-18 ended that. Every platform whose guidelines could be
read asks third parties to use its official files only, and most forbid redrawing, outlining or
recolouring the mark. Tabler's licence covers Tabler's drawings, not the trademarks they depict, and
Tabler publishes no policy on brand icons. A mark we attest can't be taken back if a platform objects.

## Decision

**When the clip links to a listed platform, the picker strip offers that platform's own black mark
first. The file is the platform's official download, unchanged in shape and colour. The app draws it
into a 512 × 512 PNG and attests it as the clip's image, as any pick is (0266).**

- **The list** is the platforms whose guidelines allow a third party to show the mark as a link to a
  profile or work there, and that publish a black file we could download without asking:

  | Platform | Hosts | File |
  | --- | --- | --- |
  | LinkedIn | `linkedin.com`, `lnkd.in` | the black [in] bug (PNG, 840 × 779) |
  | GitHub | `github.com` | the black Invertocat; GitHub allows it as a social button to a profile |
  | Bluesky | `bsky.app` | the black butterfly; Bluesky allows it as a social icon without asking |
  | Mastodon | `mastodon.social`, `mastodon.online` | the black mark |
  | Dribbble | `dribbble.com` | the media kit's mark, in Dribbble's near-black `#060318` |

  A host matches itself and every subdomain. The files live in the app's
  `assets/platform-marks/`, and `@permapress/imprint`'s platform list maps hosts to them.
- **Colour.** Each mark keeps its file's colour. We don't recolour it to `--ink`: recolouring is an
  alteration the guidelines forbid. All five are black or near-black, so none is blue (principle 08).
- **Drawing.** The mark is contained, never stretched, inside an eighth of the edge of clear space on
  each side (64px at 512), and centred. Mastodon asks for 36px of clear space; 64px covers it.
- **In the strip.** The clip's platform's mark comes first, before the page's images, even on a page
  that couldn't be read or is gone. *Choose an icon* under the strip shows the other platforms' marks,
  and a pick joins the strip.
- **What is saved.** The PNG is written through the pick path (`addPortfolioWorkRun`) as an icon:
  width and height are its edge. Nothing is stored about which mark it was.
- **When the page can't be read.** If the add run's probe answers `unreadable` for a listed host, the
  row arrives with that platform's mark instead of initials. A page that can be read keeps 0266's
  default: its `og:image`, else its own icon, else initials.
- **The card contains every square image except a photo.** Only an icon is stored with a size on a
  clip that isn't an Image, so `portfolioClipIsIcon` is now any square size on any kind but Image.
  Before, it was a Site only, and an icon on a Page (a platform mark on an unreadable link, or an icon
  picked under 0266) was drawn cover-fit and cropped. An Image clip's size is its photo's, which
  still covers.

## What the guidelines said

Read 2026-12-18. Where a platform's own page couldn't be fetched, it is left out rather than guessed.

- **Left out, rules forbid it:** Facebook (no outline, only its blue or white mark), TikTok (written
  permission for any use), Vimeo (links only to vimeo.com, no derivative works).
- **Left out, no official black file without accepting terms we haven't:** Threads and Instagram
  (Meta's download asks to accept its terms), Spotify (its files come under its Developer Terms,
  written for apps that play Spotify content).
- **Left out, unread or no usable file:** X (its brand toolkit refuses automated fetches), YouTube,
  Medium, Behance (Adobe allows its product logos only under a partnership), Apple Podcasts (its icon
  only as a PSD, only in a row of like icons), SoundCloud (no confirmed black Cloudmark file),
  Substack (not checked).

A platform joins the list when someone reads its guidelines, finds that they allow this use, and
downloads its official black file. Its file goes in `assets/platform-marks/` unchanged and gets a
row in `THIRD_PARTY_NOTICES.md`.

## Alternatives

- **Tabler Icons' `brand-*` outlines in `--ink`.** The first draft. Refused: they are redrawn marks,
  which the guidelines of every platform we could read forbid.
- **A mark the renderer draws and never attests** (0266's deferred option). Refused: the reader, the
  site and every redraw would carry it, and a clip's image would differ from what was attested.
- **Brand colours.** Refused: blue logos sit against principle 08, and a strip of full-colour logos
  outshouts the page's own images.
- **Fetch LinkedIn as `facebookexternalhit`.** Refused: it passes our fetcher off as another
  company's, and it would still return the member's photo, not a logo.
- **Marks only when the page can't be read.** Refused: a GitHub profile can be read and offers the
  author's photo, and authors asked for GitHub's mark.

## Consequences

- The marks are the platforms' trademarks, outside the repository's MIT licence.
  `THIRD_PARTY_NOTICES.md` says so and names each file's source.
- `@permapress/imprint` gains the platform list (host → file), shared by the picker and the add run.
  The add run's default changes for listed hosts it can't read; the API does not change.
- `@permapress/reader` contains square images on every kind but Image (above).
- A platform's later redesign changes nothing already attested. Updating a file in
  `assets/platform-marks/` changes only later picks.
