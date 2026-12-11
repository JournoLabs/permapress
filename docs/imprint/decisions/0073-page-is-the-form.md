# 0073 — The page is the form

- **Status** — Accepted; *“There is no preview mode”* **superseded by [0188](./0188-manage-pages-offer-preview.md)** for publication, portfolio and identity manage; for portfolio manage, the whole record **superseded by
  [0208](./0208-portfolio-details-is-a-guest.md)**
- **Date** — 2026-09-02
- **Argued in** — study 14 §02, §14; extends study 09 §07
- **Supersedes** — —

## Context

Study 09 settled edit-in-place for identities ([0039](./README.md)). Study 14 found the same
failure on publications and post metadata: a separate `/edit` layout drifts from the reading
surface, and a "preview" mode invents a second truth.

## Decision

The page is the form. A second layout for editing is a second page, and the two will drift.
`/edit` routes for identity and publication manage surfaces redirect to or render the same live
page. There is no preview mode — attested fields are public the moment they are sealed.

## Alternatives

A dedicated edit chrome with a Preview toggle — refused; it recreates the split study 09 closed.

## Consequences

- Identity and publication manage UIs fold form atoms into the detail page head and body.
- List and breadcrumb links target the live page, not a parallel edit path.
- Post **body** editing remains out of scope until the editor is drawn; title/summary may still
  use form atoms on the post manage surface.
