# 0101 — Posts without a publication live under `/posts/{slug}-{trunc}`

- **Status** — Accepted; the *Routes* and *Cross-path resolution* tables are **superseded by [0135](./0135-a-post-may-be-in-many-titles.md)** (a sealed post is always reachable on the host still stands)
- **Date** — 2026-09-12
- **Argued in** — no study — decided in review (public routing; publication is optional on Post)
- **Narrows** — [0063](./0063-wordmark-owns-host-pages.md)’s “post pages belong to a title”; extends the
  route table of [0083](./0083-slug-and-uid-trunc.md). [0041](./README.md) applies only when a
  publication owns the post.

## Context

`publication` on Post is an optional Relation. Authors can publish without assigning a title. The
host had only `/{pubSlug}-{pubTrunc}/{postSlug}-{postTrunc}` ([0083](./0083-slug-and-uid-trunc.md)),
so unaffiliated posts had no public URL, and directory pages dropped them. Resolution also rendered
an unaffiliated post under any guessed publication segment when the relation was empty.

[0063](./0063-wordmark-owns-host-pages.md) and [0095](./0095-public-masthead.md) already give the
wordmark to every public page that is not a publication’s document. A post with no title is not a
title’s document.

## Decision

**A sealed post is always reachable on the host. Affiliation chooses the path and the masthead, not
whether the page exists.**

### Routes

| affiliation | path | masthead |
| --- | --- | --- |
| has publication | `/{pubSlug}-{pubTrunc}/{postSlug}-{postTrunc}` | publication (0041 / 0095) |
| no publication | `/posts/{postSlug}-{postTrunc}` | host wordmark (0063 / 0095) |

Version permalinks later mirror [0051](./README.md) under the same prefix
(`/posts/{postSlug}-{postTrunc}/v/{versionUid}` when unaffiliated).

`posts` remains a reserved first segment ([0083](./0083-slug-and-uid-trunc.md)). Do not put
unaffiliated posts at the root (collides with the publication namespace) or under `/identities/…`.

### Cross-path resolution (live seed, every request)

Re-read via `getSeed`. No separate redirect store.

| request | live relation | response |
| --- | --- | --- |
| `/posts/…` | none | 200, host chrome |
| `/posts/…` | points at a publication | **301** → `/{pub}/{post}` |
| `/{pub}/{post}` | matches that publication | 200, publication chrome |
| `/{pub}/{post}` | empty | **301** → `/posts/{post}` |
| `/{pub}/{post}` | other publication | **404** |

Empty under a publication path must not 200 with that title’s masthead. A 301 to the host path
preserves old title URLs after unassign without pretending the post still belongs there. Guessing
an arbitrary publication segment while unaffiliated only yields the host redirect.

### Chrome

[0041](./README.md) (publication masthead on the post) holds only when a publication owns the post.
Otherwise the wordmark owns the bar ([0063](./0063-wordmark-owns-host-pages.md),
[0095](./0095-public-masthead.md)). Host footer and record panel are unchanged
([0094](./0094-record-is-asked-for.md), [0096](./0096-host-footer-is-the-sitemap.md)).

## Alternatives

- **Root `/{postSlug}-{trunc}`.** Rejected: shares the publication namespace; ambiguous first segment.
- **Identity-nested `/identities/…/{post}`.** Rejected: a post is not owned by one identity the way a
  title owns its documents; multi-author bylines break the path.
- **404 when unaffiliated under a former publication path.** Rejected: unassign would break shared
  links that the host can still serve at `/posts/…`.

## Consequences

- [0083](./0083-slug-and-uid-trunc.md)’s route table gains the host-post row; trunc rules are
  unchanged.
- [0063](./0063-wordmark-owns-host-pages.md)’s “post pages belong to a title” applies only to posts
  that have a publication.
- `/posts` and identity archives include unaffiliated posts; ReaderCard omits the publication
  kicker when there is none ([0069](./0069-public-post-list.md)).
