# 0194 — A first-time note is pinned to a consequence, not to chrome. There are two

- **Status** — Accepted
- **Date** — 2026-10-13
- **Argued in** — no study — click-through `prototype/permapress-imprint-onboarding-app.html`
- **Supersedes** — —
- **Extends** — [0129](./0129-estimate-is-a-fact-beside-publish.md), [0159](./0159-a-toast-reports-what-you-just-did.md), [0182](./0182-view-page-goes-to-the-live-page.md)

## Context

The two moments where PermaPress differs from what an author expects are the first Publish and the
first live page. A tour cannot reach either. A confirm on Publish is refused by 0129.

## Decision

**The publish note** opens under Publish the first time an unpublished item can be published. It
says the version becomes permanent, names the three run steps, points at the estimate when it is
shown, and says what Unpublish can and cannot do. It blocks nothing; pressing Publish dismisses it.

**The live note** opens under the editor’s *Published · address* fact when a run finishes in front of
the author, the first time. It says the page is live at that address and that it is signed, and where
the record is (More → *View attestation on EAS*) when the chain has an explorer.

Anatomy is 0159’s floating layer: `--paper`, 1px `--rule`, radius zero, the floating shadow, 13.5px
ink, a quiet *First time* fact, and one bold underlined action, **Got it**. No icon, no fill, no blue,
no beacon. It fades in with `--motion-fade`.

One note at a time. Each shows once per device. It never takes focus; Esc dismisses it; it is never
shown during a run. A note is never the only place a fact lives.

There is no sign-in note: the Start row says what an account is for.

## Alternatives

- **A seal note.** Drawn in the click-through. Refused for now: the post editor does not draw the seal.
- **A first-publish confirm.** Refused: 0129.

## Consequences

- `FirstTimeNote` wraps the Radix Popover with an anchor and no trigger. Keys `note.publish` and
  `note.live` in the Start store.
