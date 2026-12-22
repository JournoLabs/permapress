# 0321 — A Re-publish needs a link back from the site to the author's PermaPress page

- **Status** — Accepted
- **Date** — 2026-12-18
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Re-publish reads a site and publishes its posts under the author's account (0320). Without a check,
anyone could re-publish someone else's site, and a seal can't be taken back. The check has to work
on sites whose authors can't edit the theme, and it has to hold when they approve, not only when
they start.

## Decision

A Re-publish reads a site only after the site shows it belongs to the author, and checks again at
each approval.

- **What counts.** A link on the home page, an about page or a recent post to the author's
  PermaPress page: an identity or publication page whose seed the wallet or one of its managed
  accounts attested, or the account's `/@handle`. The page's seed uid is read from its head.
- **The phrase.** A site that can't link may instead publish a one-off phrase the app shows, in any
  of those pages. It lasts 7 days; checking again after that issues a new one.
- **What doesn't count.** Comment threads, recent-comment widgets and `rel=ugc` links: anyone can
  write there.
- **Scope.** A pass covers the address's host and path. A link on `example.com` says nothing about
  `blog.example.com`.
- **At approval.** The link is read again once the signature checks out, so an unsigned request
  never makes PermaPress fetch the site. Gone, and the approval
  is refused with the reason; unreadable, and the author tries again rather than being told it's
  gone.

## Alternatives

- **DNS or a file at a well-known path.** Refused: hosted platforms such as Substack let authors do
  neither.
- **A check at the start only.** Refused: a site can change hands or drop the link between starting
  and approving.
- **Trust the author.** Refused: publishing someone else's site is an anti-goal, and permanent.

## Consequences

- Public PermaPress pages carry their seed uid in the head so the check can read it.
- Feeds have the same gap today; this record doesn't change Auto-publish's feeds.
- The site is read as `PermaPressArchive/1`, obeys robots.txt and waits between requests to one
  host.
