# 0062 — The public identity page is a live index of sealed posts this name has signed

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 12 §01, §05, §08, §09
- **Supersedes** — —

## Context

Study 09 designed the identity page inside the app. Study 10's byline and study 11's publication
header both linked to a public identity URL that did not exist. A post page is a view of one sealed
record. A publication page is a live index of sealed records that currently point at a title. An
identity is the third shape: the identity *record* is a sealed seed (name, bio, portrait, banner),
but the list under it is every sealed post this name has signed. Caching that URL as if it were a
sealed document is how a writer shows last year's bylines for a week.

## Decision

**The public identity page is a live index of sealed posts this name has signed. It may never be
cached as if it were one of them.**

Four regions:

1. **Masthead** — the wordmark, not a publication mark. See [0063](./0063-wordmark-owns-host-pages.md).
2. **Head** — study 09's geometry: 160px wash-or-photo banner, 96px circle overlapping by 48px, name
   at 27/800, bio, facts. Never generate the banner. Never invent a handle.
3. **Archive** — study 10's reader cards, newest sealed first. Publication name in the kicker.
   Drafts and version numbers are not a stranger's business. Empty: *No posts sealed yet*.
4. **Footer** — the wordmark and a line that names the renderer. No colophon: this page is not a
   sealed document.

Compose the cache, don't unify it: the head from the identity attestation (immutable), the archive
from the current list (short-lived). The probe queries EAS only.

The public count is **posts sealed**, not study 09's posts signed. An unattested identity is not a
public page.

## Alternatives

- **Ship the in-app identity page with the chrome filed off.** Rejected: drafts, version numbers
  and edit-in-place are author tools.
- **Treat it as a sealed page** under [0049](./0049-pull-revalidation.md)'s render key. Rejected:
  the list moves independently of the identity head.
- **Treat it as a publication page with a circle.** Rejected in study 12 §04: a person is not a
  title, and may sign in more than one.

## Consequences

- Needs a listing query the renderer does not have. See [`schema-gaps.md`](../schema-gaps.md).
- Open question #4 in [`open-questions.md`](../open-questions.md) is closed.
- Principle 36.
- Premium never restyles this page. [0057](./0057-premium-restyles-this-page.md) remains
  publication-only.
