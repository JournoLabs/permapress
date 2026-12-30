# 0361 — A title names its author's own site as the original

- **Status** — Accepted
- **Date** — 2026-12-30
- **Argued in** — no study — decided in review
- **Supersedes** — [0334](./0334-a-publication-names-its-posts-home.md), its *anything else, absent
  included, keeps the PermaPress page*, for a title with an address;
  [0357](./0357-a-reader-shows-the-network-or-the-titles-its-owner-lists.md), its *links nowhere* for
  a clip whose post the site doesn't show
- **Extends** — 0334, [0135](./0135-a-post-may-be-in-many-titles.md) (which page is canonical), 0357

## Context

An author can run the Reader on their own domain (0357). Their title is then on their site, on
`permapress.xyz` and on every other Reader that shows the network, and each names itself as the page
search engines should index. The author's own domain competes with the copies, and nothing in the
record says which one is theirs.

## Decision

**`homeAddress` on Publication, an optional text field, is the address of the author's own site. A
Reader that shows the network tells search engines that the original is there.**

- The value is an `https` origin on a named host, such as `https://words.example.org`. A value with a
  path, query, port or sign-in, over `http`, or whose host is an IP address or has no dot is ignored
  when read, as if the field were empty.
- `rel=canonical` and `og:url` name `{homeAddress}/{title}` on a title's page, and
  `{homeAddress}/{title}/{post}` on its posts' pages and their version pages. A post at `/posts/…` is
  in no title and names itself.
- **The order.** The first of these that applies:
  1. the post's original page, when its title says `canonicalHome: source` and the post has one (0334)
  2. on a `titles` site, the site itself
  3. the title's `homeAddress`
  4. the site itself

  A title's page skips the first.
- **A portfolio's clip** that pins a post the site doesn't show links to the post at
  `{homeAddress}/{title}/{post}`, in a new tab, when the post is in a title with an address and the
  address isn't this site's. Otherwise it links nowhere, as 0357 says. A clip whose post is hidden is
  still left out.
- `permapress.xyz` keeps its page for the title and each post, with no notice and no redirect.
- Nothing checks that the author's site is up, or that it shows the title.

## Alternatives

- **Reusing `Publication.url`.** Refused: it is a link the author gives for the title, and says
  nothing about copies of the title's pages being there.
- **Redirecting to the author's site.** Refused: the page here would go down with their domain.
- **Per post.** Refused, as in 0334: one rule per title is what a reader of the site can predict.

## Consequences

- If the domain lapses, search engines are sent to a dead page until the author clears the field and
  publishes the title.
- A page follows a change to the field after its `s-maxage` and one stale serve.
- A title without the field keeps the canonical it had.
