# 0188 — Publication, portfolio and identity manage offer Preview. It is 0179's guest, typesetting the host's index page

- **Status** — Accepted; the open alternative *Restore 0073 literally … Not decided here* **decided by
  [0214](./0214-manage-draws-the-public-head.md)**
- **Date** — 2026-10-11
- **Argued in** — no study — mockup `prototype/permapress-imprint-public-preview-app.html`
- **Supersedes** — the sentence *“Identity and publication manage are unchanged. They
  are still the form, with no Preview”* in [0179](./0179-post-preview-is-a-guest.md); *“There is no
  preview mode”* in [0073](./0073-page-is-the-form.md), for these three surfaces
- **Extends** — [0179](./0179-post-preview-is-a-guest.md), [0182](./0182-view-page-goes-to-the-live-page.md),
  [0054](./0054-publication-page-is-a-live-index.md), [0062](./0062-identity-page-is-a-live-index.md),
  [0095](./0095-public-masthead.md)

## Context

0073 refused Preview on identity and publication manage because the manage page *was* the public
head, edited in place. That is not what shipped. `PublicationEditPage`, `PortfolioEditPage` and
`IdentityPage` are a head plus a `max-w-2xl` form: Name, Description, Website, Logo, Cover Image (or
Display Name, Profile, Avatar, Banner). None of them shows the host masthead, the archive under the
head, the footer, the address, or the phone setting (banner 100, mark 44, name 22). The identity
head is closest, and it still sits in app chrome beside the sidebar.

Publish here is a commit (principle 45), so *Published, edited since* is a real state on all three
surfaces. The author cannot see what a stranger will get until it is permanent. That is the same
problem 0179 solved for posts. A publication with no posts is also a blank page to everyone who
visits it (principle 31). The author should be able to see that before strangers do.

## Decision

**Each of the three manage pages gets 0179's Preview: a quiet ink control, eye and the word
*Preview*, first in the head slot before the estimate and Publish. ⌘⇧P opens it too.** It is offered
in every state.

**The guest is 0179's, unchanged in shape.** It is a full viewport with a 56px bar and no scrim, at
Desktop / Tablet 768 / Phone 390 as real iframes. The selected size is ink. Keys `1` `2` `3` switch
sizes, and Escape goes back.

| Left | Centre | Right |
| --- | --- | --- |
| **Edit** (back). The name, then one fact | Desktop / Tablet / Phone | Publish with its estimate, the run chip, or *View page ↗* when there is nothing to publish |

- **Facts** are 0179's: *Not published · the address is set when you publish*; *Your edits, not
  published · live page is {address}*; *This version is live at {address}*. The address comes from
  the last published version (0182), never from unsaved fields.
- **What is typeset.** The host's index page over what the form holds now. That means the wordmark
  masthead (0095, 0063), the banner or wash, the mark or portrait, the name, description or profile,
  facts, the archive and the footer. The archive is real published posts, not a specimen, and
  drafts are omitted.
- **Honesty.** No seal against the name, and no record panel. Links are inert and say *Links do not
  open from a preview.* A draft title or name has no archive, so it previews as the empty state. The
  bar says so once: *No posts until one is published into it* or *No posts until this name signs
  one*. A published title with no posts needs no note: the page's own *No posts yet* says it.
- **Portfolio.** The guest typesets whatever `portfolios/[id].astro` renders. The *Work* list in the
  mockup is a proposal for that page, not part of this record (schema-gaps: Portfolio public layout).

**The manage head fact gains 0182's sentences**, replacing the Published / Draft / Edited tags:
*Not published. The address is set when you publish.*; *Published {date}. Edited since; {address ↗}
still shows the published version.*; *Published {date} · {address ↗}*. Pass the URL to
`PublishHeadActions` so More offers *View page ↗* here too.

## Alternatives

- **B · Edit | Read in place.** A segmented control swaps the form for the page inside the app.
  Closest to 0073, but it shows the page at the app column's width (672px) beside the sidebar, and
  it cannot show a phone, which is where the banner and mark change most. Drawn in the mockup;
  rejected.
- **Restore 0073 literally: make the manage page the public head, edited in place.** Still the
  better end state for the head. It does not show the archive, the masthead or the phone setting,
  so it would not remove the need for Preview. Not decided here.
- **View page only (today, once 0182 reaches these pages).** It shows the published version, not the
  edits, and nothing for a draft.
- **A share link for an unpublished head.** Deferred with open question 26.

## Consequences

- `PublicationEditPage`, `PortfolioEditPage` and `IdentityPage` mount the 0179 guest. Build the guest
  once, with a renderer prop.
- The guest needs `PublicationHeader` and `IdentityHeader` from `@permapress/reader` in specimen mode,
  with no seal. Neither is imported by the app today. `apps/site` and the app must share them, or the
  preview lies.
- The archive is the author's synced, published posts, filtered and sorted with the host's own
  `@permapress/imprint` helpers (`relationUid`, `relationUids`, `homePublication`,
  `postPublishedTimeMs`). The app does not depend on `@seedprotocol/query`, so a post another wallet
  sealed into the title, or a co-author's post, is missing from the preview until it does. Drafts
  are never in it.
- The site's masthead and footer are now `@permapress/reader` components (`Masthead`, `Wordmark`,
  `HostFooter`); `apps/site` wraps them, so the preview and the host draw the same chrome.
- 0179's Consequences say its guest is not yet built. This record adds three callers to it, not three
  guests.
