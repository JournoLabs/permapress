# 0063 — The wordmark owns every public page that is not a publication's

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 12 §04
- **Supersedes** — the "one public page" clause of [0061](./0061-public-publication-list.md). The
  rest of 0061 stands.

## Context

Study 10 gave the masthead to the publication. Study 11 kept it there, then made one exception: the
public list of publications belongs to the host, so the wordmark takes the left-hand side. 0061
called that list *the one public page whose left-hand side is the wordmark*. An identity is not a
publication. Putting the person's name in the masthead duplicates the largest type on the page.
Putting a publication mark there pretends the person belongs to one title, which the object model
denies.

## Decision

**An identity is a person on the host. The wordmark owns the masthead. The person owns the head.**

More generally: **the wordmark owns every public page that is not a publication's.** Post pages and
publication pages belong to a title. Identity pages, both directories (`/publications`,
`/identities`), and marketing belong to the host.

The bar is still 56px, one hairline, one session-aware control (Sign in / Open in PermaPress /
Edit). No RSS glyph on an identity page until a per-identity feed exists. Edit for the owner lives
in the masthead, never also in the head.

## Alternatives

- **Publication masthead on an identity.** Rejected: a byline that writes for two titles cannot have
  one of them in the chrome without lying about the other.
- **Identity name in the masthead** (Twitter's sticky bar, always on). Rejected: the name is on the
  page twice before you have scrolled, and we have no sticky second bar.

## Consequences

- Principle 35's "one public page" sentence is stale; see principle 37.
- 0061's directory ruling is otherwise unchanged.
- Mastodon's qualified handle (`@user@instance`) was pointing at this split: a person on a host,
  with the host named in the chrome and the person named in the head.
