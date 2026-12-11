# 0185 — Assigning a name is not a map edit. It is written at once and never pauses Auto-publish

- **Status** — Accepted; *written when the author picks* on a row that holds items **superseded by
  [0244](./0244-an-authors-entry-names-a-list-of-identities.md)** (picks wait for **Assign**); *then
  releases held runs* **superseded by [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)**
- **Date** — 2026-10-09
- **Argued in** — no study — mockup `prototype/permapress-imprint-feed-map-authors-app.html`
  (steps 7–10, commit-row fact)
- **Supersedes** — —
- **Extends** — [0150](./0150-test-and-turn-on-wait-for-save.md),
  [0153](./0153-runs-show-state.md) (*saving pauses*),
  [0184](./0184-a-name-nobody-assigned-holds-its-item.md)

## Context

While Auto-publish is on, any change to the map is an edit. Save pauses the pipeline until the author
runs Run test and turns it on again (0150, 0153). That is right for a change to title, slug, html or a
transform: it changes what every future post contains, and it should be tested first.

[0184](./0184-a-name-nobody-assigned-holds-its-item.md) asks the author to assign names while the
pipeline runs, often from a held run, often weeks after setup. The lookup entries live on the authors
edge of the mapping document. If adding one counted as a map edit, releasing a held post would pause
the whole feed, and the author would have to test and turn on again to publish one byline. Nobody
would use Hold.

## Decision

**A lookup entry on the authors edge (add, change, clear) is not a map edit. Once a pipeline exists,
it is written when the author picks, with no Save, and it doesn't change whether Auto-publish is on.**

- It doesn't mark the page edited. *Save first: {what} changed since the last save* never names an
  author entry. Save and Run test stay as they were.
- It is reversible for future items. Clearing or changing an entry affects only items that haven't
  run yet. Published runs keep the identity they were published with.
- Changing an existing assignment (Jane Doe → a different identity) gets a toast with Undo, as any
  reversible act does (principle 20). Releasing a held item is 0184's 4-second Undo.
- The commit-row fact while on says so: *Running the saved map. Assigning a name doesn’t pause it: an
  author entry changes who the next items name, nothing else.*
- **Still a map edit:** the authors source field, its transform, and the 0184 sentence. The sentence
  decides what publishes for every unknown name, so it follows When's rule and goes through Save.
- **Before a pipeline exists** (first visit), entries are part of the draft map and are persisted by
  the first Save, with the 0122 confirm (0150).

## Alternatives

- **Treat entries as map edits (today's implication).** Refused. Hold would cost a pause and a re-test
  per byline.
- **Make entries a separate document, outside the mapping.** Not needed. The persist format stays
  `lookup.entries` on the edge (mapping 0.7). Only the save path and the dirty check change.
- **Let any map edit apply without pausing.** Out of scope. That is the live-draft *Update* of Phase 3
  ("Spec: Auto-publish — test it before it runs"). This record carves out one edit
  that is safe now.

## Consequences

- API: an endpoint that writes only the authors edge's `lookup.entries` on an existing pipeline
  (upsert by normalised value, or clear). It refuses any other change to the mapping document, leaves
  `enabled` alone, and doesn't invalidate the last Run test. It then releases held runs for the
  assigned string (0184).
- App: the page's saved-vs-current comparison ignores `lookup.entries` on the authors edge. A
  picker change on a saved pipeline calls the endpoint instead of marking the draft dirty.
- Draft identities can't be written as entries on a running pipeline until they are published. That
  is why assigning a *new* identity from a held run publishes it first (0184's confirm), and the
  `seedLocalId` → `seedUid` swap happens before the write.
- Phase 3's live draft, when it lands, should keep this carve-out rather than fold entries back into
  *Update*.
