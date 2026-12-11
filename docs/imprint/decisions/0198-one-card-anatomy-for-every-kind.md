# 0198 — A portfolio card has one anatomy. The kind sets the media slot, the facts and one action

- **Status** — Accepted
- **Date** — 2026-10-14
- **Argued in** — no study — proposal `prototype/permapress-imprint-portfolio-links.html`; decided in review
- **Supersedes** — —
- **Extends** — principles 01, 02, 03, 15, 25, 28, 58; [0002](./0002-locked-slot-true-fallback.md),
  [0047](./README.md), [0094](./0094-record-is-asked-for.md)

## Context

A portfolio mixes articles, photographs, videos, episodes, print PDFs and social posts. The question
was whether each kind gets its own card. Behance and Dribbble use one cover card for everything;
Linktree gives each link a Classic or Featured layout; Journo Portfolio lets the author build
anything. Muck Rack's imageless text rows are a named complaint.

## Decision

**Every card has the same parts in the same order: media slot, kind and outlet, title, facts, one
action. The kind changes what fills the slot, which facts are listed and what the action is. It
never changes where the text starts (principle 01).**

| Kind | Detected from | Media slot | Facts | The one action |
| --- | --- | --- | --- | --- |
| Article | `text/html` that isn't a known player | Saved `og:image`; else the outlet's mark; else two initials | Outlet · date · role | *Read ↗* (the original) |
| Photograph | `image/*`, or a dropped file | The image | Dimensions · credit · date | *Open full size* |
| Video | oEmbed (YouTube, Vimeo), or `video/*` | Poster frame and duration | Platform · date · duration | *Watch on {platform} ↗*. Plays in place only when we hold the file |
| Episode | oEmbed (Spotify, Apple), an RSS enclosure, or `audio/*` | Show art; else a waveform drawn from the file | Show · role · duration | *Play* when we hold the file; *Listen on {show} ↗* otherwise |
| PDF | `application/pdf`, or a dropped file | First page, rendered | Outlet · print date · pages | *Open PDF* (our copy) |
| Post | Bluesky, Mastodon and X URL patterns; a PermaPress post | The post's text, set in Imprint | Network · date | *View on {network} ↗*; *Read* for a PermaPress post |

- **The kind is a word on the card, never a hue** (principle 58).
- **The slot is never invented** (principle 02, [0002](./0002-locked-slot-true-fallback.md)). No
  generated pattern, no colour derived from the title.
- **The image is ours.** `og:image` and poster frames are stored with the clip, so the card never
  loads from the outlet (principle 25).
- **No third-party players or widgets on the public page.** A play glyph on a YouTube card opens
  YouTube (principle 15). Embeds would add other companies' session-aware elements to a page that
  has exactly one (principle 28) and the cookies [0047](./README.md) keeps off it. Posts are set as
  text for the same reason.
- **Squares contain** (principle 03): media is at 16px radius; only the person is a circle.
- **No seal on the card.** A clip's record is asked for from its own page or panel, as a post's is
  ([0094](./0094-record-is-asked-for.md)).

## Alternatives

- **A card design per kind.** Refused: six reading patterns in one list, six components to keep in
  step.
- **Native embeds (YouTube iframe, Spotify widget, tweet embed).** Refused for the reasons above.
  Readers lose inline playback of video we don't hold.
- **A per-tile size, Bento-style.** Refused: sizing tiles turns a portfolio into a layout job and
  the text no longer starts in a predictable place. Featured ([0200](./0200-a-portfolio-is-named-sections.md))
  covers "make this one bigger".

## Consequences

- `@permapress/reader` gains one portfolio card with a media-slot switch, not six components.
- The detector must tell a player URL from an article; a misdetection is fixed by the author's
  *Kind* field, never by guessing harder.
- A waveform needs the audio file; without it the slot falls back to show art or initials.
