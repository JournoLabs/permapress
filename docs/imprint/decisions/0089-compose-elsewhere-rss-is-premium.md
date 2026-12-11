# 0089 — PermaPress does not compete on composition. Premium ships RSS → Seed

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (product direction)
- **Supersedes** — principle 48; the “Write is the product / New post is the ink pill / the product is a press” clauses of [0079](./0079-empty-posts-list.md)

## Context

Sixteen studies treated the in-app editor as the unwritten centre. Open question #2 asked for it
seven times. Principle 48 made *New post* the weighted action and Bring-in the other way in.
Chrome was specified to lose so a writer composing in Imprint would see the prose, not the frame
([0088](./0088-authoring-app-is-a-tool.md)).

That is not the product we are building next. The working hypothesis is that premium users already
have a composing tool, and will not switch. PermaPress’s job is to pick those posts up and seal
them. The editor that exists today is a cleanup surface for one-shot URL import ([0080](./0080-bring-in-is-one-flow.md)).
UX research may retire it. Until that research happens, we do not spend a study on it, and we do
not keep foundations that only make sense if writers live here.

What ships first for premium is not a theme editor ([0057](./0057-premium-restyles-this-page.md))
and not a composing editor. It is a map: RSS XML fields → PermaPress schema, so a new feed item
becomes a new sealed post without anyone opening the SPA.

## Decision

**PermaPress does not compete on text editing.**

- Premium users compose in the tools they already use.
- PermaPress reads an RSS feed they point at, applies a field map they set, and publishes a new
  Post to Seed when the feed receives a new item.
- The in-app editor remains for the import flow: one URL (or file) → local draft → cleanup →
  Publish. That path is [0080](./0080-bring-in-is-one-flow.md) and is not the product centre.
- There is no editor study and no editor redesign. The body of a post is not an Imprint surface
  we owe a drawing. If research later retires the editor, this record is why that is allowed.

**The first premium surface is the feed map.**

- The author names a feed and maps its XML to the Post schema (title, summary, html, feature
  image, slug, authors, and whatever else the map can honestly fill).
- A new item on that feed starts a publish run ([0077](./0077-publish-starts-a-run.md)) without a
  second confirm. Connecting the map is the commit of the *pipeline*. Each item is still a
  snapshot; Publish-the-verb is the system’s, not a button the author presses per post.
- [0080](./0080-bring-in-is-one-flow.md) stays the one-shot HTML import. A feed map is not a
  smarter file picker on that form, and it is not a Ghost zip.

**Action weight inverts.**

[0079](./0079-empty-posts-list.md) still governs empty-list anatomy: a fact, then unequal actions,
no chooser cards, no dashed island. It no longer governs *which* action is primary. Ingest
outranks compose. Exact empty-state copy is not designed here.

## Alternatives

- **Compete on the editor** (Ghost, Substack, a ninth study). Refused as the present direction.
  Research can reopen this; it does not block premium.
- **Keep Write-is-the-product until the map exists.** Refused: that weighting is already wrong in
  the principles, and every screen drawn from it will have to be undone.
- **Ship publication-page theme tools first** ([0057](./0057-premium-restyles-this-page.md)).
  Deferred. 0057 remains the contract when that surface is drawn. It is not what premium ships
  first.
- **Seal the field map on the publication record.** Not decided here. The map is operational
  config for a PermaPress service; default assumption is PermaPress-held, keyed by publication
  seed uid, like the theme overlay. See [`schema-gaps.md`](../schema-gaps.md).

## Consequences

- Principle 48 is rewritten. Open question #2 (editor never drawn) is closed as *not a study*.
  Open question #2b (publication-page editing tools) is not blocking premium.
- [0088](./0088-authoring-app-is-a-tool.md) is the matching chrome decision: the app is a tool
  because the picture is the published record and the incoming feed, not a composing surface.
- Manual Publish on a local draft is unchanged ([0076](./0076-publish-is-the-only-commit.md),
  [0077](./0077-publish-starts-a-run.md), [0085](./0085-publish-unpublish.md)).
- Do not draw the feed-map UI as a warning-yellow “sync health” dashboard. Interrupted and
  failed items are facts, in the language of [0080](./0080-bring-in-is-one-flow.md) and
  [0013](./README.md).
- A source the machine cannot map is omitted until it can, never drawn as a working control
  ([0080](./0080-bring-in-is-one-flow.md) already says this for files).
