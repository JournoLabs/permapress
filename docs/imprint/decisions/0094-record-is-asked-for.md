# 0094 — The published page ends at the last sentence. The record is asked for.

- **Status** — Accepted; the “seal plus *Published*” control is **superseded by [0096](./0096-host-footer-is-the-sitemap.md)**; the “dateline is still the attestation timestamp” clause is **superseded by [0108](./0108-date-published-is-author-dateline.md)**; what the attestation row holds is **superseded by [0135](./0135-a-post-may-be-in-many-titles.md)** (it lists each live Inclusion; four rows remains the ceiling); the four-row ceiling is **superseded by [0252](./0252-the-record-panel-is-one-timeline.md)**
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (public post page; the colophon as shipped reads as a lecture)
- **Supersedes** — the always-on wash colophon of [0045](./0045-the-colophon.md); the author card’s place after the article in [0070](./0070-author-card-is-a-pointer.md); the “More from” coda of [0071](./0071-more-from-is-three-cards.md)

## Context

Study 10 put a wash band after the last sentence so a stranger would understand that a published
page is a view of a signed record. Study 13 then stacked an author card and three neighbour posts
under it, because Ghost and Substack do. Shipped, the sequence is: manifesto, hashes, compositor
credit, a second byline, a second archive. It argues the product. A reader who came from a
newsletter host did not ask for that argument.

The facts the colophon held are still true. The dateline is still the attestation timestamp
([0085](./0085-publish-unpublish.md)). The renderer still must not claim the *page* is permanent
([0046](./0046-typesetting-not-in-the-record.md)). Blue still means you can check it yourself
(principle 08). What failed is treating the end of an article as the place to teach those things.

The byline already carries the seal and *Published*. That is the discovery surface. The publication
name in the masthead already goes to the live index ([0054](./0054-publication-page-is-a-live-index.md)).
The author name already goes to the identity ([0062](./0062-identity-page-is-a-live-index.md)).

## Decision

**A published post ends when the prose ends.** After the last sentence: breathing room, then the
host footer. No wash band, no “The record”, no explainer, no author card, no “More from”.

**The record is a panel the byline opens.** The control is the existing dateline — seal plus
*Published {date}*. The panel holds the facts [0045](./0045-the-colophon.md) allowed, and nothing
else: published datetime, attestation, Arweave transaction, earlier versions when that list exists.
No leading sentence. No compositor paragraph. Four rows remains the ceiling.

The panel is paper, one hairline, no tint. It is the same bytes for everybody: a `<dialog>`, not a
session island. The compositor credit stays in the host footer, which already names Imprint.

Identity and archive remain doors in the head: the name, the title. They are not restated under
the article.

## Alternatives

- **Keep the colophon, drop only the explainer.** Rejected: a labelled hash table after the last
  sentence is still a lecture. The wash exception existed to mark that lecture as not-prose.
- **Inline `<details>` after the article.** Rejected: the page still continues past the prose, and
  a disclosure at the end is what you put on a study.
- **Side panel from a new chrome control.** Rejected: the seal is already the control. A second
  affordance would be the manifesto in a different shape.
- **Keep the author card and “More from”.** Rejected: both are restatements of links the head
  already offers, placed where Ghost puts a subscribe wedge. We refused the wedge
  ([0047](./README.md), [0070](./0070-author-card-is-a-pointer.md)). Keeping the husk is how the
  page still reads as a clone.

## Consequences

- Principle 06 loses its wash exception. A page that holds journalism is paper through the last
  sentence. The host footer is chrome (one hairline), not a tinted band.
- Principle 23 still names the dateline as the attestation timestamp. The panel names that date
  when asked; the colophon no longer does it in-flow.
- [0046](./0046-typesetting-not-in-the-record.md) stands. The sentence lives on the host footer.
- [0070](./0070-author-card-is-a-pointer.md)’s card anatomy (portrait, name, seal, bio; no Follow,
  no count) is unchanged if a card is drawn elsewhere. It is not drawn on the post page.
- The publication listing query no longer feeds a post-page coda. The publication page remains
  the index.
- The version list remains a schema gap; the panel ships without it until query exposes it.
