# 0249 — Publish asks who wrote a post that names nobody. No byline is a quiet path behind a confirm

- **Status** — Accepted
- **Date** — 2026-10-29
- **Argued in** — no study — click-through `prototype/permapress-imprint-publish-byline-app.html`
  (steps 1–14)
- **Supersedes** — [0191](./0191-first-run-is-a-start-modal.md)’s “identity only once a first post
  is published” (item 4 of the modal): the first Publish may now make an identity
- **Extends** — [principle 79](../principles.md) and [0184](./0184-a-name-nobody-assigned-holds-its-item.md)
  (a byline is a person the author chose), [0098](./0098-post-details-is-a-guest.md) (Authors lives in
  Details), [0076](./0076-publish-is-the-only-commit.md), [0077](./0077-publish-starts-a-run.md)

## Context

On the post editor, Authors is a picker in the Details guest, closed by default (0098). Nothing
checks it before a run starts. A post with no authors publishes with no name on the page and
appears on no identity page, and the version keeps that byline. The author never saw the choice.

0184 settled the same problem for a feed: a wait costs only time, and a wrong byline is permanent.
The editor has no queue to hold an item in, but it has the moment the author presses Publish.

Some authors do want no byline. The product should allow it without making it the easy path.

## Decision

**When the snapshot names no author, Publish asks who wrote it. Pressing the answer is the
choice and starts the run.**

- **When it asks.** Publish on the post editor (in the head, or in the Preview guest) opens the
  question when `authors` is empty, unless the post's published version also names nobody. Then
  the post was published with no byline by choice, and an update keeps it without asking. With an
  author set, Publish runs at once, as before.
- **Where.** A popover anchored to the Publish pill. On a narrow screen, a bottom sheet. Publish is
  never drawn disabled for a missing author (principle 13, 0076).
- **With identities.** *Who wrote this?* · *A published version keeps its byline.* · the owner's
  identities, one radio row each, then **New identity…**. The identity this device last published
  a post under is selected as a suggestion, else the first. The `--press` button names the
  selection: **Publish as {name}**. Pressing it writes `authors`, closes the popover and starts the
  run (0077). One author here; more are added in Details like any edit.
- **No identity yet, or New identity….** A name field, *Your name as it will print*, the fact *This
  also publishes an identity: a public page under this name that lists the posts it signs. A photo
  and bio can come later.*, and once a name is typed, the two records: the identity, then the post.
  **Publish as {name}** creates the identity draft, writes it to `authors` and starts the run. The
  SDK publishes a related draft with the post, so it is one run.
- **No byline.** Under a hairline at the foot, a small `--ink-3` text button, **Publish with no
  byline…**. Nothing points at it. It opens a confirm in the same popover, the one confirm here
  because this choice can't be walked back (principle 20):

  > **Publish with no byline?**
  > The page prints no name, and the post won't appear on any identity page. The record still shows
  > which account signed it.
  > **This version keeps no byline for good.**
  > If this is house copy, *an identity named for {publication}* prints that name instead.
  > **Back** · **Publish with no byline**

  The action is an ink outline pill, never `--press`. There is no “don't ask again”. The house-copy
  link opens the new-identity form, filled in with the publication's name when the post names one
  (else the sentence reads *an identity named for the publication* and the field is empty).
- **Details.** With no author, Authors states a fact: *Nobody yet. Publish will ask.* When the
  published version names nobody: *No byline. This post was published that way.*

## Alternatives

- **Disable Publish until an author is set.** Refused: principle 13 and 0076. The disabled pill
  would be the only message.
- **Assign the account's identity automatically.** Refused: principle 79. A name nobody chose.
- **A confirm dialog on every Publish.** Refused: principle 20. The question appears only when the
  post names nobody, and the common answer is one click.
- **No byline in the More menu, or on ⌥-click.** Refused. More is away from the moment the
  question is asked, so people looking for it would not find it; a modifier click is invisible and
  unreachable by keyboard and screen reader.
- **Send an author with no identity to the Identities page.** Refused: it loses the Publish they
  started. The name field makes the identity in place.

## Consequences

- App: `PublishHeadActions` takes an optional `publishAsk`; the head's and the Preview guest's
  Publish open it instead of running when it is set. `PublishBylineAsk` (Post) is the popover. The
  rule is `bylineAskNeeded` in `helpers/bylineAsk.ts`.
- App: the last byline is remembered per device (`permapress:last-byline`), written when the
  popover publishes.
- The estimate beside Publish covers the post until the identity draft exists; a new identity's
  cost is not in the number shown in the popover. The run itself publishes both.
- Feed Auto-publish is unchanged: 0184's sentence still decides there.
- 0191's item 4 no longer means “identity only after the first post”: the first Publish may make
  one.
