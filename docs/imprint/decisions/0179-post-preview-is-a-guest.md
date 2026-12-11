# 0179 — The post editor offers Preview. It opens a full-viewport guest at three widths

- **Status** — Accepted; the sentence *“Identity and publication manage are unchanged”* **superseded by [0188](./0188-manage-pages-offer-preview.md)**
- **Date** — 2026-10-08
- **Argued in** — no study — mockup `prototype/permapress-imprint-post-preview-app.html`
- **Supersedes** — the sentence *“Preview is not offered — a draft’s truth is the page”* in
  [0097](./0097-more-opens-a-menu.md), for the post editor only
- **Extends** — [0098](./0098-post-details-is-a-guest.md), [0115](./0115-sample-preview-is-a-guest.md),
  [0178](./0178-the-editor-edits-the-body.md), [0092](./0092-connect-is-chrome-not-press.md)

## Context

0097 refused Preview because of [0073](./0073-page-is-the-form.md): the page is the form, so a
preview invents a second truth. That holds for identity and publication manage. Those pages are the
public record. It stopped holding for the post when [0098](./0098-post-details-is-a-guest.md) made
the editor canvas the document, not the page.

On the post editor, the author sees TipTap at the app's body setting. Title, dek and byline are in
Details, and the host's masthead, measure, feature and phone breakpoint appear nowhere. Since 0178,
Publish assembles the head from the Post's fields. The author cannot see the page a stranger will
get until it is permanent. Ghost and Substack both answer this with a preview at desktop and mobile
widths. Our case is stronger, because Publish here cannot be walked back.

## Decision

**Preview is a quiet ink control in the post editor head, between Details and Publish.** It shows
an eye icon and the word *Preview*. ⌘⇧P opens it too. It is offered in every state, including a
published Post with no edits, where it shows the live address.

**It opens a full-viewport guest, the same shape as 0115.** It is not a modal, has no scrim, and is
not an SPA route with the sidebar. The bar is 56px:

| Left | Centre | Right |
| --- | --- | --- |
| **Editor** (back). The title, then one fact | **Desktop / Tablet / Phone**, a segmented pill | Publish, or the run chip |

- **Facts.** A draft: *Not published · the address is set when you publish*. A published Post with
  edits: *Your edits, not published · live page is {path}*. A published Post with no edits: *This
  version is live at {path}*. No invented `{slug}-{trunc}` before Publish
  ([0115](./0115-sample-preview-is-a-guest.md)).
- **Widths.** Desktop fills the stage. Tablet is 768px and Phone is 390px, framed with a hairline
  on `--wash`. Each frame is an iframe, so the host's own media queries run. A frame wider than the
  window scales down and says so: *shown at 92%*. The selected size is `--ink` fill with white
  text. It is never `--seal` and never `--press`. Keys `1` `2` `3` switch sizes, and the last size
  is remembered per device.
- **Motion.** Switching size moves the frame by `--motion-enter` on `--motion-enter-ease` ([0165](./0165-motion-tokens.md)). Opening the guest does not
  animate it. Under reduced motion nothing moves ([0167](./README.md)).
- **What is typeset.** The public compositor over what the editor holds now: the head from the
  Post's fields (0178 §1, without saving), the home title's masthead, the feature from the image
  property, and the body. This is the host page, not 0119's archival fragment. The author is
  asking what a stranger will see.
- **Honesty.** No seal. The dateline is *Preview · {n} min read*. No record panel. Links and the
  session element are inert, and a click on one says *Links do not open from a preview.*
- **Masthead.** Always the Post's home. Other titles render the version they pinned
  ([0134](./0134-inclusion-pins-a-version.md)), so previewing edits under them would show a page
  that will not exist. The bar states that once: *{Title} keeps the version it pinned*.
- **Publish in the guest.** The guest is its own screen with one `--press` fill (0092). Publish
  here is the same verb as the head. It closes the guest and starts the run in the head slot
  ([0077](./0077-publish-starts-a-run.md)).

Identity and publication manage are unchanged. They are still the form, with no Preview (0073).

## Alternatives

- **Keep 0097: no Preview.** Rejected: the editor stopped being the page in 0098. The author then
  has no way to see the masthead, the measure or the phone setting before a permanent Publish.
- **Preview in a new tab at a host `/preview/{token}` URL** (Ghost's share link). Deferred: it
  needs a host endpoint and an unlisted, unauthenticated render of unpublished words. Revisit if
  authors ask to send a draft to an editor.
- **A side-by-side split with the editor.** Rejected: at Phone width it is two cramped columns,
  and it is the second layout 0073 warns about.
- **Physical device bezels.** Rejected: radius carries meaning (principle 04). A notch says
  nothing true about the page.
- **An Email or Social tab** (Substack, Ghost). Not offered: there is no email (principle 15).
  A link-card view is open until the host's Open Graph image is decided. One real tab would be a
  heading (principle 07).

## Consequences

- 0097’s Preview sentence is superseded for posts. `PublishHeadActions` gains
  `onPreview` next to `onDetails`.
- `apps/site` and the SPA must typeset a post from the same compositor, or the preview lies. This
  is the reader-package question 0115 deferred. It is now load-bearing.
- The compositor needs a specimen mode: no seal, a *Preview* dateline, and inert links. 0115 already
  names `PostArticle` specimen mode.
- Building the head from unsaved Details fields means calling 0178's assemble step without saving
  it.
