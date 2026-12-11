# 0110 — A publication created from the feed map is a name on that page

- **Status** — Accepted; **Connect waits for seed uid** clause superseded by [0118](./0118-save-test-turn-on.md) (Save / Turn on wait for a seed uid); **pipeline key remaining a seed uid** superseded by [0128](./0128-pipeline-id-is-django.md)
- **Date** — 2026-09-18
- **Argued in** — study 17 §04, §11, §12
- **Supersedes** — —
- **Extends** — [0089](./0089-compose-elsewhere-rss-is-premium.md), [0074](./0074-editable-hairline-not-well.md)

## Context

Feeds `Create publication` wrote an empty seed and routed to
`/publications/:id/edit`. The picker then omitted titles without a `seedUid`, so the
control that was supposed to help you start took you off the map and hid the thing you
just made. A pipeline handle needs a name. Banner, description, address, and staff are
a different job.

The store is still keyed by publication seed uid (0089, schema-gaps). A name-only local
publication cannot Connect until it is sealed. Hiding drafts was the shipped way to stay
honest about that API. It made Create a trap.

## Decision

**A publication created from the feed map is a name on that page. The author does not leave.**

- *New publication* reveals a name hairline on the publication row. Create writes the
  seed with that name, selects it, and stays. Cancel puts the picker back. No route.
  No modal — naming is reversible (trash); a dialog is for the action that cannot be
  walked back ([0035](./README.md)).
- The empty state *is* that field: a fact, then a name. Not a dashed island, not a
  button that leaves.
- Owned drafts appear in the picker. Mapping and Load sample do not need a uid.
- Connect is not drawn without a seed uid. State the fact (*Publish The Ledger to
  connect this feed.*) and a quiet way to open the publication. Do not auto-publish
  a name so the API is happy. Do not offer a Connect that cannot write.

Create-and-open-manage on the Publications list is unchanged.

## Alternatives

Navigate to manage — refused; a second page for one field.
A modal — refused; correct type, wrong container; implies a confirm.
Silently publish the new title — refused; Publish is still the only commit of a
snapshot ([0076](./0076-publish-is-the-only-commit.md)).
Keep hiding drafts — refused; it made Create a lie.

## Consequences

- `createPublication` accepts an optional name. Feeds uses it. Other callers may still
  create an empty seed and route to manage.
- Principle 57.
- The pipeline key remaining a seed uid is an open engineering item, not a license to
  bounce the author to a form. A later record may accept a local id and swap in the
  uid at first seal.
