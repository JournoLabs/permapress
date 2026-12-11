# 0133 — A name is printed on a masthead only after that person agrees

- **Status** — Accepted; *Agreement is a signature the Publish carries* **superseded by [0302](./0302-inclusion-and-staff-are-attestation-pairs.md)**
  (the person attests their own half of a Staff pair)
- **Date** — 2026-09-29
- **Argued in** — study 21 §01, §03, §06; review of its click-through
- **Supersedes** — — (narrows study 21’s *Add a name*)

## Context

Study 21 drew `staff` as masthead copy: identities printed in the head of the public page, committed
by Publish. Adding a name needed nothing from the person named. On a product whose promise is that
you can check who said what, a title could print a journalist’s identity in its head without them
ever having agreed. It is the same forgery [0132](./0132-inclusion-needs-both-sides.md) refuses for
posts, applied to people.

## Decision

**Staff is asked. A name is printed only after the person agrees and the owner Publishes.**

| state | owner sees | person sees | public head |
| --- | --- | --- | --- |
| asked | row, *Asked. Printed once they agree and you Publish.* · × cancels | Identities → their identity → **Mastheads**: *The Ledger asked to print your name in its head.* **Agree** · *Not now* | nothing |
| agreed | row, *Agreed. Not yet published.* Publish lights. | *You agreed. The Ledger has not published the change yet.* | nothing |
| printed | row in head order | *Your name is in its head.* · *Leave the masthead* | the name |
| removed or left | *Removed. Not yet published.* · *Keep* | — | the name, until the next Publish |

- The owner’s own identity is printed without an ask.
- Agreement is a signature the Publish carries into the publication version, the same shape as
  0132’s. `staff` stays a `list` of Identity relations; the signatures are a schema gap.
- *Leave the masthead* is immediate on the host and final at the owner’s next Publish. The public
  head stops printing a name the person has left even before that Publish.
- Being named is not a permission, and it does not put the person’s posts in the title.
- Owner copy says *Ask a name*, not *Add a name*.

## Alternatives

- **Study 21: the owner adds, Publish commits.** Rejected: the masthead is public and the person
  named never agreed.
- **The person attests membership themselves.** Rejected: a masthead is the title’s speech. The
  person consents; the title prints.
- **Staff as a permission list.** Refused in study 21 §08, and still refused.

## Consequences

- Identities gain a **Mastheads** section on the identity page ([0073](./0073-page-is-the-form.md):
  the page is the form). No new route.
- Staff rows on the owner’s page split into *Waiting* and *Printed, in head order*
  ([0138](./0138-inclusion-at-scale.md)).
- Head order is the owner’s. A way to reorder staff rows is not yet drawn.
- `admins` still has no job.
