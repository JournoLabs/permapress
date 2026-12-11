# 0191 — First run is a Start modal, opened once. A Getting started block in the sidebar reopens it and says when it leaves

- **Status** — Accepted; “on the first visit to Posts” superseded by [0196](./0196-first-visit-goes-to-posts.md); “identity only once a first post is published” superseded by [0249](./0249-publish-asks-who-wrote-a-post.md) (the first Publish may make one)
- **Date** — 2026-10-13
- **Argued in** — no study — click-through `prototype/permapress-imprint-onboarding-app.html` (Start as → Modal)
- **Supersedes** — —
- **Extends** — [0079](./0079-empty-posts-list.md), [0139](./0139-feed-map-is-a-sequence.md)

## Context

There was no onboarding. A new author landed on an empty Posts list and met three unfamiliar ideas
(local drafts, permanence, signing) one error message at a time. *Connect a wallet to publish* was
the first explanation of what an account is for.

The comps split two ways. Ghost puts a checklist in place of the dashboard and marks a step done when
it is clicked. Substack runs a wizard that ends in network-growth screens. Intro slides and coachmark
tours were drawn and refused in the click-through: slides teach nothing measurable (NN/g, 2020) and
force a seal with no record behind it; a tour points at chrome before there is a reason to care and
cannot point at Publish, which does not exist until there is a draft.

## Decision

**Start is a modal over the shell. It opens by itself once, on the first visit to Posts, while no
post of this author’s has been published.** The app behind it is dimmed (`--ink` at 25%, as the other
dialogs) and is the real tool.

It holds, in order:

1. **How publishing works here**: three cards ([0193](./0193-how-it-works-is-three-cards.md)).
2. **Where are your posts now?** One question, three answers in principle 48’s order: a feed, a post
   at a web address, nowhere yet. A radio list of sentences. Answered, it is one line with *Change*.
   The feed answer is omitted when billing is off, because Premium cannot be bought (principle 15).
3. **Getting started**: the minimum path for the answer, at most three rows
   ([0192](./0192-a-step-is-done-when-it-is.md)). Omitted until there is an answer (0139).
4. **When you’re ready**: identity, publication, feed. Only once a first post is published. Quiet pills.

Choosing a step closes the modal and goes there. Sign-in started from the modal returns to it. Closing
(×, *Not now*, Esc, the backdrop) keeps the answer and the place.

**Getting started is not a nav item.** A row in the nav list reads as a place that is always there.
It is a block at the foot of the workspace nav, on `--wash`: *Getting started*, the steps still
waiting on you (*2 to go*, `--ink-3`), the fact *Goes away after your first publish.*, and two
underlined verbs, **Open** and **Hide**. After the first publish it reads *You’re set up* for the rest
of that session, then leaves for good. Hide leaves for good at once.

## Alternatives

- **A `/start` page that is the landing route.** Drawn (Start as → Page). It keeps the steps in view
  while the author works, but it looks permanent and asks for a route. Refused in review for the modal.
- **Intro slides; a coachmark tour.** Refused, above. Both remain in the click-through.
- **A nav item called Start with a count.** Refused in review: it looked permanent.
- **Seeded sample content** (Ghost’s *Coming soon*). Refused: a published post nobody wrote
  (principles 02, 22).

## Consequences

- `StartModal` is hosted once in `App`. The block lives in `NavBody`, so the mobile sheet has it too.
- Per-device state in localStorage: the answer, hidden, auto-opened, cards read. No step state is stored.
- The landing route stays `/posts`.
