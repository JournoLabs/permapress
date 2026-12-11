# 0071 — More from this publication is three cards, then the title

- **Status** — Accepted; the post-page coda is **superseded by [0094](./0094-record-is-asked-for.md)**
- **Date** — 2026-09-02
- **Argued in** — study 13 §05
- **Supersedes** — study 10's unbounded "more from" coda. The *existence* of the coda and
  the refusal of cross-network related ([0047](./README.md)) stand.

## Context

Study 10 ended the article with an open list of other posts from the same title — the
same reader cards study 11 then made into the publication page
([0054](./0054-publication-page-is-a-live-index.md), [0059](./README.md)). Leaving that
list unbounded on every article is how a post page becomes a second archive, cached as if
it were a sealed document. The cards move independently of the record above them.

## Decision

**More from this publication is three cards, this post omitted, newest sealed first. The
rest of the archive is the publication page.**

The section label — *More from {name}* — is the link to the archive. A second "See all"
row is a heading with extra clicks. If the title has fewer than three other sealed posts,
show what exists. A one-post title has no coda; the label still links to the publication
page.

On a post that already belongs to this title, the kicker does not repeat the publication
name: date · reading time, then title, then summary, then the image if there is one.

These three cards are **not** in the render key. The document is
`hash(theme + uid)` and immutable ([0049](./0049-pull-revalidation.md)). Compose the coda
in, the way the publication page composes its archive.

Premium cannot restyle this coda. It is on the post page, and
[0057](./0057-premium-restyles-this-page.md) already refused that.

## Alternatives

- **Unbounded list, as study 10 drew.** Rejected: a second publication page, keyed wrong.
- **Related by tag, or cross-title recommendations.** Rejected: [0047](./README.md).
- **No coda.** Rejected: three facts that the title is alive, then a door. Cheap, and
  honest.

## Consequences

- The publication listing query ([0054](./0054-publication-page-is-a-live-index.md)) also
  feeds this coda — same read, limit three, exclude the current uid.
- A cached article must not bake last month's neighbours into the sealed render.
