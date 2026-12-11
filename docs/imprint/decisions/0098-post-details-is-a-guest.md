# 0098 — On the post editor, Details is a guest. The canvas is the document.

- **Status** — Accepted; the “`SidePanel` stays unused” consequence is **superseded by [0226](./0226-unimported-code-is-deleted.md)** (SidePanel is deleted; Details is still not a remount)
- **Date** — 2026-09-06
- **Argued in** — no study — decided in review (0097 put the envelope on the canvas; a document is not a form)
- **Supersedes** — the “post metadata lives on the page” sentence of [0097](./0097-more-opens-a-menu.md); the “labeled Details sheet” alternative refused in 0097

## Context

[0097](./0097-more-opens-a-menu.md) put title, summary, feature image, authors, and publication
above TipTap so they would not hide behind a kebab. Shipped, those fields own the first screen.
The prose is an appendix. That is a CMS form, not a writing surface.

[0073](./0073-page-is-the-form.md) applies to identity and publication manage: those pages *are*
the public record. Study 14 already split the post: *“The body will not — a document is not a
form.”* [0077](./0077-publish-starts-a-run.md) refused a side panel as the **publish run** home.
Neither record forbids an envelope drawer for a document.

Ghost, Medium, Obsidian, and Gutenberg keep the canvas empty and put the envelope in a panel
asked for by name (or a gear). Daily use of the post editor wants the same split.

## Decision

**On the post editor the canvas is the document.** Head (title as a fact, Publish, More), then
TipTap. No Details section. No Body label.

**Details is a guest.** A quiet ink control in the head, the word *Details*, opens a right-hand
paper sheet: title, summary, feature image, authors, publication. Same motion as Runs and the
public record panel. Closed by default.

Identity and publication manage are unchanged. Those pages remain the form
([0073](./0073-page-is-the-form.md)).

[0097](./0097-more-opens-a-menu.md) still holds for the overflow: More opens a menu. Runs is
asked for by name. Publish stays in the head. The kebab is still not a toolbox toggle.

## Alternatives

- **Keep metadata on the page.** Rejected: the envelope precedes the document and reads as the
  product.
- **Restore the kebab as the panel toggle.** Rejected: that hid Publish. 0097’s head slot stands.
- **Details only inside More.** Rejected: an extra click to reach the envelope Ghost puts on a
  gear. The word is the control.
- **Title as a 27px field on the canvas.** Not decided here. The head states the title; the
  field lives in Details until an editor study exists ([0089](./0089-compose-elsewhere-rss-is-premium.md)).

## Consequences

- `PostManageFields` render in the Details sheet, not on `PostEditPage`.
- Principle 46 keeps More-as-menu. The post editor adds Details as a second named guest.
- `SidePanel` stays unused. Details is a new guest, not a remount of the old toolbox.
