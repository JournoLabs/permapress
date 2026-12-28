# 0182 — View page opens the live page. Runs offer it in the right column; the post editor prints the address

- **Status** — Accepted; *when* the link appears is **superseded by [0290](./0290-view-page-waits-for-the-host.md)** (it waits for the host)
- **Date** — 2026-10-09
- **Argued in** — no study — mockup `prototype/permapress-imprint-view-page-app.html`
- **Supersedes** — —
- **Extends** — [0097](./0097-more-opens-a-menu.md) (the menu), [0153](./0153-runs-show-state.md)
  (the run row), [0155](./0155-no-explorer-no-seal-link.md) (a base that may be `none`),
  [0179](./0179-post-preview-is-a-guest.md) (the editor's facts)

## Context

Nothing in the authoring app took an author to the page a stranger reads. A run that reached
*Published* showed the seal and a uid, and stopped there. A published Post showed *Published* and a
date, and the More menu offered *View attestation on EAS* but not the page. The author had to work
out `{slug}-{trunc}` by hand or find the post on the host.

Two rules constrain the answer. Blue means a record you can check (principle 08), and the page is not
the record, so this link cannot be blue. The product never offers an action it cannot perform
(principle 15), and there are several states where there is no page: a draft, a run still working,
a revoked seed (a host 404, [0081](./0081-revoked-is-host-404.md)), and an environment with no host.

## Decision

**One verb, *View page*, with an ↗. It opens the post's canonical home on the host
([0135](./0135-a-post-may-be-in-many-titles.md)) in a new tab, or in the system browser on
desktop. It is ink, never `--seal`. It is drawn only when there is a page.**

### Runs

- A **Published** row puts *View page ↗* in its right column: 12.5px, semibold, `--ink-2`,
  underlined on hover. It is a quiet text control, not a pill, because nothing waits on the author.
  The column still holds one thing (principle 13). Failed and held rows keep *Try again* there.
- The link fades in when the row reaches Published ([0166](./0166-rows-make-room-then-fade-in.md)).
  Preparing… and Publishing… rows have none.
- A run whose post was later unpublished still reads *Published*, since that is what the run did, and
  adds *· Unpublished {date}*. It has no link.
- The title stays text. It is kept free for opening the post in the editor.

### Post editor

- **The head fact prints the live address, and the address is the link**, in mono, middle-truncated,
  with the full URL as its title:
  - Published: *Published {date} · {address ↗}*
  - With edits: *Published {date}. Edited since; {address ↗} still shows the published version.*
  - Publishing a new version: *Publishing a new version. Until it finishes, {address ↗} shows the
    previous one.*
  - Draft: *Not published. The address is set when you publish.* No address.
  - Unpublished: *Unpublished {date}. The host no longer serves this page. The record stays on the
    network.* No address ([0085](./0085-publish-unpublish.md)).
- **More gains *View page ↗*** between Runs and View attestation. It is absent, not disabled,
  whenever the fact has no link.
- No new control in the head slot. Details, Preview, Publish and More already fill it.
- The address is built from the **last published version**: its slug and its home. Unsaved Details
  never change where the link goes.

### No host

The environment carries a public host origin, which may be `none`, as for 0155's explorer bases.
When it is `none`, the editor prints the path as plain `--ink-3` text, and neither Runs nor More
offers *View page*.

## Alternatives

- **The run title is the link.** Quieter, and drawn in the mockup. Refused: it spends the title on
  an external destination, and opening the post in the editor wants that title next.
- **A *View page* control in the post editor's head slot.** Refused: a fourth quiet control beside
  Details and Preview. The fact line already describes the live page, so the address belongs there.
- **Disable the menu item when there is no page.** Refused: an action the product cannot perform is
  not drawn (principle 15; [0064](./0064-follow-is-an-attestation.md) treats Follow the same way).
- **Link the address in the Preview guest bar too.** Allowed, since the bar sits outside the inert
  frame (0179), but not required by this record.
- **List every title that includes the post.** Not offered. They are in the record panel (0135).

## Consequences

- `@permapress/imprint` gains `publicPostUrl(post, home, hostOrigin)` over the existing `postPath`.
  It returns `null` for no host, no published version, or a revoked seed. Every caller handles
  `null`, as with `easAttestationViewUrl`.
- A new per-environment setting for the host origin (`VITE_PUBLIC_HOST`; `PUBLIC_HOST` in the desktop
  shell). It sits next to the chain profile and accepts `none`.
- `runRowState` (`feedMapFirstPublish.ts`) and the Runs rows in `FeedMapPage.tsx` need the post's
  slug and the pipeline's publication. The run returns the slug, or the app reads it from the synced
  seed.
- `PublishHeadActions` gains the menu item; `PostEditPage`'s head fact gains the address.
- Two host behaviours become load-bearing, and both are open questions:
  [28](../open-questions.md#28-a-404-in-the-seconds-after-a-seal) (a cached 404 just after a seal)
  and [29](../open-questions.md#29-a-stale-slug-must-301) (a stale slug must 301).
