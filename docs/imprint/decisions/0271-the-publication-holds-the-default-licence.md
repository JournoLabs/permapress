# 0271 — The publication holds the default licence. A licence takes effect at the next Publish

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review. Click-through: `permapress-imprint-licence-app.html`
- **Supersedes** — —
- **Extends** — [0089](./0089-compose-elsewhere-rss-is-premium.md), [0211](./0211-a-pin-is-a-version-and-a-time.md),
  [0270](./0270-a-licence-is-chosen-by-answering-four-questions.md)

## Context

Most posts arrive by feed and Auto-publish (0089). Nobody stands at a per-post moment to choose a
licence, so a choice made only on the post would leave every pipeline post at All rights reserved.

A licence can also be changed after a post is published. Either the change applies at once, to the
post from then on, or it is part of what the next Publish seals. Applying it at once lets a licence
and the text it covers drift apart: an author could relicense words a reader already copied under
the old terms, and the record would not say which words were covered by which licence.

## Decision

**A publication has a default licence, set in a new Record section on publication manage. Each
Publish, by hand or by Auto-publish, copies the post's licence into what it seals: the post's own
choice if it has one, else its publication's default.**

- **A post with no publication, and a publication whose default was never set, default to All
  rights reserved.** PermaPress never picks an open licence for an author.
- **A licence change is an unpublished change.** It takes effect at the next Publish, and governs
  that version and later ones.
- **A published version keeps the licence it had.** Changing a post's licence or its publication's
  default never rewrites a published version. An open licence on an earlier version can't be
  withdrawn, and the consequence line in the field (0270) says so.
- **Auto-publish uses the same rule.** A post from the feed takes its publication's default.
  Reading a licence from the feed item (`creativeCommons:license`, `dc:rights`) is a later row in
  the feed map, with the publication default as its fallback.

## Alternatives

- **The licence applies at once, as its own attestation, separate from Publish.** Rejected in
  review: the licence and the text it covers could drift apart.
- **An account-level default.** Rejected: an author with a personal blog and a staff title wants
  different defaults, and the publication is where the *Record options* report put the other
  record defaults (kind of writing, language).
- **No default.** Rejected: every Auto-published post would stay All rights reserved, whatever the
  author wants.

## Consequences

- Publication manage gains a Record section. The licence is its first row. Kind of writing and
  language join it when Post can hold them (schema gaps).
- The Publish snapshot includes the resolved licence, so the pending diff and *What changed* can
  name a licence change.
- How the copy is sealed is [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md).
