# 0138 — Inclusion lists keep one shape from zero to a hundred; counts are for what waits on you

- **Status** — Accepted
- **Date** — 2026-09-29
- **Argued in** — review of study 21 (`permapress-imprint-inclusion-scale-app.html`)
- **Supersedes** — — (replaces study 21’s staff chips)

## Context

Study 21 drew every list at two or three items. At 20, staff chips wrap into a wall of names. At 100,
a submissions section pushes the archive off the page. Nothing said how an owner finds out that
offers are waiting, or how an author finds out a title asked for a piece, in a product with no server
session and no notifications.

## Decision

**Where they live.** No new routes and no new nav items.

| who | path |
| --- | --- |
| owner | Publications (nav) → Publications list, row meta *{n} waiting* → `/publications/:id`: head, then **Staff**, **Submissions**, **Posts** → Review guest |
| author, posts | Posts (nav) → Posts list: an **Asked** group above the rest, each row with its per-title state → post → Details guest → Publication row |
| author, mastheads | Identities (nav) → identity row *{title} asked* → `/identities/:id` → **Mastheads** |
| visitor | public title → head slot **Submit** → chooser of their published posts |

**Counts.** A nav item, a list row and a section label may show a host-observable count in
`--ink-3`, for things **waiting on you** only: offers waiting for an owner, asks waiting for an
author. No dot, no colour, no badge, and no count of anything else. *Publications 3* never means
three titles.

**Shape.**

- Staff is rows at every size, never chips. On the owner’s page: *Waiting* (asked, agreed, removed
  but unpublished) above *Printed, in head order*.
- Each section shows a first slice (staff 8, offers 5, asked 3, posts 10), then **Show all {n}**
  expands in place. No route, no tabs ([0038](./README.md), [0073](./0073-page-is-the-form.md)).
  Waiting rows are always above the fold.
- A **Find** field appears only when a list passes 12.
- Offers are **oldest first**. The section label reads *{n} waiting · oldest {age}*, with a **Review from
  the oldest** ink pill. The Review guest reads *{i} of {n}*, with Previous and Next, and moves to
  the next offer after Accept or Decline.
- **Nothing is accepted in bulk.** Each Accept is a record the owner signs after reading.
- Closing the door keeps the queue: *Not taking new submissions. {n} still waiting.*
- **Empty** is the list with nothing in it ([0079](./0079-empty-posts-list.md)): *No staff. The head
  names the title only.* · *No offers waiting.* · *No posts in this title yet.* · *No title prints
  your name.* · *No titles are taking submissions right now.*

**Public head.** It prints up to five staff names, labelled *Staff*, then *and {n} more*. That link
opens a Staff section on the same page as identity rows. No `/staff` route
([0058](./README.md)). With no staff, there is no staff line.

## Alternatives

- **A notifications centre.** Rejected: no server session, and it would be a second inbox beside
  the page that is the form.
- **A Submissions route or tab.** Refused in study 21 §08.
- **No nav count.** Considered. The Publications list row would then be the only signal, and an owner
  would have to go looking. The count is observable and changes whether you open the page. Flagged
  for review against principle 14.

## Consequences

- LeftNav items take an optional trailing count.
- The Posts list gains an *Asked* group. Row state is words, and only *In {title}* carries the seal.
- Staff reordering is undrawn.
- A per-name *Stop taking offers from {name}* in Review is undrawn, pending a decision on offer
  spam (open question 22).
