# 0357 — A Reader shows the whole network or the titles its owner lists

- **Status** — Accepted; *links nowhere*, of a clip whose post the site doesn't show, **superseded by
  [0361](./0361-a-title-names-its-own-site-as-the-original.md)** when the post's title has its own site;
  *every page unless the owner sets `SITE_INDEX=on`* **superseded by
  [0362](./0362-a-network-sites-owner-lists-the-titles-to-index.md)**, which adds a list of titles
- **Date** — 2026-12-29
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0337](./0337-the-site-is-its-own-app-in-front-of-the-reader.md) (the paths the Reader
  owns), [0132](./0132-inclusion-needs-both-sides.md) and
  [0135](./0135-a-post-may-be-in-many-titles.md) (which title a post is in),
  [0348](./0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md) (claims)

## Context

Anyone can run `apps/reader` on their own domain. As written it shows every record on its chain, so
a person who wants a home for their own titles would publish strangers' posts under their name, and
one who wants the whole network has no way to leave out a record they won't answer for. A record's
address ends in eight characters of its id, which another record can be made to match, so what a site
shows can't be decided from an address.

## Decision

**A site's owner chooses, when the Reader starts, between the whole network and a list of titles. One
module answers whether the site shows a record, and every route and list asks it.**

### Settings

Settings are environment variables read once, when the Reader starts. A change needs a restart. A
missing or wrong one stops the start and is named. `SITE_SCOPE` is `network` or `titles` and has no
default, so nobody lists strangers' records by leaving a line out. `SITE_TITLES` and `SITE_HIDDEN`
take full record ids, never the eight characters. `permapress.xyz` is `network` with nothing hidden.
Canonical and share URLs come from `SITE_ADDRESS`, not from `site` in the Astro config as 0337 says.

### What each scope shows

A record whose id is in `SITE_HIDDEN` is not shown in either scope. For the rest:

| record | `network` | `titles` |
| --- | --- | --- |
| Title | yes | it is listed |
| Post | yes, unless the title it is in (0132) is hidden | the title it is in is listed |
| Person | yes | they are an admin or staff of a listed title, or an author of a post it shows, or have claimed such an identity (0348) |
| Portfolio | yes | the wallet that attested it attested a listed title |

- A post that points at a title without being in it (0132) is not in that title here either: a
  stranger can't put a post on an owner's site, or have it hidden with someone else's title.
- A post is judged by itself and its title, never from a remembered list, so it is up as soon as its
  routes can serve it (0290). The people named on listed titles are remembered for 15 seconds.
- When two records share the eight characters of an address, one the site doesn't show never takes
  the address from one it does.
- On a `titles` site, a portfolio's clip that pins a post the site neither shows nor hides keeps the
  post's title and summary, and links nowhere. A title that isn't listed is still named as keeping a
  stand-in.
- What the site doesn't show is a 404 at every address it has: its page, its versions, its share
  image and `/posts/live`. No redirect names it.

### Hidden ids

- Hiding a title hides its posts. If its owner later unpublishes the title, posts that point at it
  stay hidden, because nothing is left to say whose title it was.
- Hiding a person removes their page and the link on their byline. Their posts stay, with the name.
- Titles, posts, people and portfolios can be hidden. A portfolio's sections and clips have no page
  and are not hidden one at a time.
- A portfolio's clip that pins a hidden post, or a post in a hidden title, is left out whole, with
  its own title and link. The portfolio's history doesn't list or count it.
- A stand-in a hidden title keeps ([0246](./0246-a-contributor-without-an-identity-gets-a-stand-in.md))
  is printed without *kept by*, so the title's name isn't on its page, its bylines or its share card.
- `/media/{tx}` is not covered: those are Arweave transactions, not records.

### Routes

- With `titles`, `/network`, `/read`, `/posts`, `/publications`, `/identities` and `/@{handle}` are
  404s. With `network` they answer, except `/@{handle}`, which only `permapress.xyz` has.
- A route that isn't on the module's list is a 404 in every scope, so a new page is left out until
  someone decides what it shows. A test compares the list with the page files.

### Search engines

Pages ask not to be indexed where a copy would compete with the original or show only part of it: on
a `network` site, every page unless the owner sets `SITE_INDEX=on`; on a `titles` site, people's
pages, which list only the posts the site shows. The 404 page always asks, except on
`permapress.xyz`, whose pages don't change.

### Paths

The Reader also owns these paths, added to 0337's list, and no site page may use them:

- anything under `/branding`: the owner's logo and icon
- `/health` and `/robots.txt`, which are reserved here and not built yet

### A read that fails

Pages are cached, so when the site's titles, the posts in them or the people they name can't be read,
the answer is an error, not a shorter list or a sure no. Claims are the exception. When EAS doesn't
answer for them:

- A person's page is printed without the posts of the stand-ins they claimed, and kept for 15 seconds
  with no stale serve.
- Someone only a claim could put on the site gets a 404, kept the same way.

On a `titles` site every 404 at a person's address is kept for 15 seconds with no stale serve,
because someone just named may not be among the people remembered yet.

## Alternatives

- **`network` when `SITE_SCOPE` is left out.** Refused: the mistake publishes strangers' records.
- **Each route decides for itself.** Refused: a route that forgets shows what it shouldn't, and
  nothing fails.
- **Judging a post by a remembered list of the titles' posts.** Refused: a new post would be a 404,
  and that 404 would be cached.
- **Listing wallets instead of titles.** Refused: a wallet's other titles, and its posts in no title,
  would appear without being asked for.
- **Dropping the posts of a hidden person.** Refused: a post can have several authors, and its title
  still stands behind it. The post can be hidden itself.
- **Dropping a clip whose post is only not listed.** Refused: the clip is the portfolio's own record,
  and nobody asked for the post to be taken off.
- **Keeping a clip whose post is hidden, without its link.** Refused: the title and summary may be
  what the owner hid.

## Consequences

- A `titles` site reads its lists by the listed titles' wallets, with no cap. On a `network` site the
  directories and people's pages still read the newest 500 posts.
- `permapress.xyz` reads nothing more than before.
- Someone named for the first time on a listed title can be a 404 for up to 15 seconds, and for the 15
  seconds that 404 is cached.
- A stand-in whose title is hidden looks like any other identity: nothing on the site says that a
  title keeps it.
- A person's page on a `titles` site leaves out their work elsewhere, and doesn't say so.
- Hiding a record takes it off one site. The record, and every other site that shows it, is unchanged.
