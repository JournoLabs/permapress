# 0256 — The original page is the author's citation, and a screenshot says who took it

- **Status** — Accepted; whether readers may open a screenshot is open question 41; the arrival line **superseded by [0257](./0257-the-record-as-read-from-real-posts.md)**
- **Date** — 2026-10-30
- **Argued in** — no study — decided in review of `prototype/record-panel-study`
- **Supersedes** — —
- **Extends** — [0113](./0113-feed-map-resolve-is-a-source.md), [0199](./0199-every-clip-keeps-a-dated-copy.md),
  [0135](./0135-a-post-may-be-in-many-titles.md)

## Context

An imported or auto-published post has a page it came from. `importUrl` is already an attested Post
property: bring-in stores the URL after redirects, and the feed map copies `link` to it (0113). Nothing
public prints it. The archive work will add a screenshot taken at publish, and neither fact should
claim more than the record proves.

## Decision

**The panel prints `importUrl` as *Original*, in ink, when it is set.**

- **The line under it** says how the post arrived: *Imported on {date}. Cited by the author.* or
  *Auto-published from the author's feed. Cited by the author.*
- **A row in the history** records the arrival, with the `importUrl` attestation.
- **No check of the original.** No *this link is dead* state, as in 0199.
- **`rel=canonical` is unchanged.** The home remains the canonical (0135). Pointing it at the
  source page is a separate decision about search, and it would take the page's standing away from
  the host.
- **The word is *Original*, for a page outside the host.** 0135's refusal of *Originally published
  in* is about titles and stands.
- **A screenshot appears only once one exists.** Until the archive feature ships the row has no slot
  and the panel says nothing about it (principle 15).
- **When one exists,** it is a thumbnail on the arrival row, with its Arweave transaction in ink and
  0199's line: *Saved from {host} on {date}. The original may have changed since.*
- **Who took it is part of the fact.** The capture's manifest says whose clock and whose browser or
  server made it, and the panel says so ("Brief: what Permavault does that the archiving package could adopt").

## Alternatives

- **Change `rel=canonical` to the source.** Deferred, for the reason above.
- **Show *Verified original*.** Rejected: nothing verifies that the author owns the page, or that it
  held these words.
- **Draw an empty screenshot slot now.** Rejected by principle 15. Principle 83's reserved slot
  applies to a known size, not to a feature that does not exist.

## Consequences

- No schema change for the original page. A screenshot needs one, and the archive package's manifest
  decides its shape.
- Posts published before `importUrl` was mapped show no original.
- 0199 restricts readers from opening a copy of another outlet's work. A screenshot of such a page
  raises the same question, so public display waits on question 41.
