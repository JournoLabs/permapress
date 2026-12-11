# 0029 — Self-hosted Geist and Geist Mono

- **Status** — Accepted
- **Argued in** — study 07 §05, reinforced by study 10 §10
- **Supersedes** — Inter and IBM Plex Mono via Google Fonts

## Context

Every study was drawn in Inter with IBM Plex Mono, loaded from Google Fonts. The app already carries
`@fontsource-variable/geist` as a dependency.

Study 10 raised the constraint that settles it. If a rendered page is ever uploaded to Arweave — see
[0046](./0046-typesetting-not-in-the-record.md) — a `<link>` to `fonts.googleapis.com` is a permanent
record with a dependency on a service that can change, rate-limit or disappear. The page would degrade
the moment the CDN did, decades after the record itself became immutable.

## Decision

**Self-hosted Geist and Geist Mono. The Google Fonts link is removed entirely, not just supplemented.**

**A permanent record may not depend on a file it doesn't own.** If the page is on Arweave, the typeface
has to be too. No published page fetches anything from a third party, ever.

## Alternatives

- **Keep Inter, self-hosted.** Defensible, and would satisfy the permanence constraint. Geist wins on
  already being a dependency and on being drawn for screen text at reading sizes.
- **System font stack.** Free and permanent, but a published page whose typography varies by operating
  system isn't a designed page.

## Consequences

- **Tracking must be re-tuned.** Every letter-spacing value in ten studies was set against Inter's
  metrics. Geist is not a drop-in and the small-caps labels are where it will show first.
- The subset needs to be chosen deliberately if a page is ever embedded — the whole family is not
  going into a self-contained HTML file.
- One fewer network origin on every page in the product.
