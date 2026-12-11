# 0097 — More opens a menu. It does not open a panel.

- **Status** — Accepted; the “Preview is not offered” sentence is **superseded for the post editor by [0179](./0179-post-preview-is-a-guest.md)**; the “post metadata lives on the page” clause and the refused Details-sheet alternative are **superseded by [0098](./0098-post-details-is-a-guest.md)**; the “`SidePanel` remains in the tree” sentence, the refused *Delete SidePanel* alternative and the remount consequence are **superseded by [0226](./0226-unimported-code-is-deleted.md)** (the chain is deleted; git history is the archive)
- **Date** — 2026-09-06
- **Argued in** — no study — decided in review (leftover kebab on the post editor and identity head)
- **Supersedes** — —

## Context

The shipped post editor hid Publish, metadata, Preview, and Runs behind a three-dot control that
opened a side panel. Identity and publication already put Publish in the head action slot
([0076](./0076-publish-is-the-only-commit.md)) but still used that leftover as a panel toggle for
Runs, or as a chevron split attached to Publish — the exact pattern study 14 refused.

[0077](./0077-publish-starts-a-run.md) demoted the side panel: the run occupies the Publish slot;
history is a guest. [0073](./0073-page-is-the-form.md) put title and summary on the post manage
surface. [0089](./0089-compose-elsewhere-rss-is-premium.md) forbids an editor redesign. The kebab
as a toolbox handle survived all three.

## Decision

**More opens a menu. It does not open a panel.**

The head action slot on post, identity, and publication manage is:

- **Publish** — `--press` pill. When a run is live, the chip replaces it
  ([0077](./0077-publish-starts-a-run.md)).
- **More** — 32px circle, three vertical dots, `aria-label="More"`. Ink-3, wash on hover. Opens a
  dropdown. Never a sheet.

The menu holds named verbs: **New version**, **Runs**, **View attestation** when a uid exists,
**Move to trash**. Preview is not offered — a draft’s truth is the page ([0073](./0073-page-is-the-form.md)).

**Runs** opens the inspector guest (the same component the chip already uses), plus this seed’s
history. It is asked for by name. It is not the publish home.

Post metadata (title, summary, feature image, authors, publication) lives on the page above
TipTap. The body editor is unchanged ([0089](./0089-compose-elsewhere-rss-is-premium.md)).

The list-row kebab (Edit / Move to trash) is a different job and is unchanged.

`SidePanel` remains in the tree, unmounted, so that direction can be restored without archaeology.

## Alternatives

- **Restyle the kebab and keep it opening the panel.** Rejected: same job, nicer clothes.
  [0077](./0077-publish-starts-a-run.md) already refused the panel as home.
- **A labeled Details control that reopens the old sheet.** Rejected: a second layout for the
  fields [0073](./0073-page-is-the-form.md) already put on the page.
- **Chevron split attached to Publish.** Rejected in study 14: a second action hidden inside the
  primary.
- **Delete SidePanel.** Rejected for now: the files are cheap to keep and the reversal is a
  product question, not a cleanup.

## Consequences

- Identity, publication, and post manage share one overflow.
- Publication drops the chevron split.
- Post `/edit` gains a head slot and an on-page Details section. TipTap stays the body.
- `SidePanel` is not imported by those pages. Remounting it is how you return to the old direction.
