# 0061 — The public publication list is a directory, not a marketplace

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 11 §13
- **Supersedes** — —

## Context

Study 04 designed the in-app publication rows (Yours / Following) and named the network list
Discover, then left it. The app ships that list as 64px cards with a seed `pubDate` and no address.
The public web tier has no index of titles at all: a stranger at `permapress.xyz` meets marketing, or
opens the app.

A publication page belongs to a title. A list of publications belongs to the host.

## Decision

The public list lives at `permapress.xyz/publications`.

**A directory of publications is not a publication. This is the one public page whose left-hand side
is the wordmark.**

The row is study 04's geometry with the Following payload plus the address:

- 40px mark (logo or letter on the accent)
- name, seal at 15px if the publication seed is sealed
- address in Plex Mono, then one clamped line of description
- right-hand fact: date of the latest sealed post — not the publication seed's attestation date

**The public list is a directory of pages a stranger can read. An empty sealed publication is not
one of them.** Tidewater Review with zero posts does not appear; its URL still resolves.

Unknown and premium titles sit in the same list, in the same row. No featured slot, no subscriber
counts, no premium badge. Sort is most recently sealed post. Chrome is wordmark · global RSS ·
Sign in. The footer names the renderer and does not repeat the wordmark.

## Alternatives

- **Cover tiles** (Substack Discover minus counts). Rejected: `coverImage` is the wrong crop, and
  publications without one become empty frames.
- **The shipped network card.** Rejected: media radius on a mark, the wrong date, no address.
- **Following rows unchanged.** Almost — a stranger still needs the address.

## Consequences

- Needs a directory read the renderer does not have. See [`schema-gaps.md`](../schema-gaps.md).
- Marketing stays at `/`. This route is the public web tier's index of titles, not a takeover of
  the homepage.
- Search is still open; see study 11 §15.
