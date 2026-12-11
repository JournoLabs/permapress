# 0159 — A toast reports what you just did. It sits at the bottom, in ink, and carries Undo when the act can be walked back

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review (the delete click-through for
  [0158](./0158-delete-auto-publish-is-a-delayed-commit.md)); anatomy from study 08 §05 and
  study 21 as narrowed by [0137](./0137-inclusion-verbs-and-runs.md)
- **Supersedes** — the shipped `sonner` setup (`<Toaster richColors position="top-center" />`)
- **Extends** — [0035](./README.md) (principle 20)

## Context

Principle 20 promises a toast with Undo for everything a dialog is not for. The studies drew that
toast (bottom, paper, hairline, an underlined Undo, and in 0137 a draining rule) but it was
never specified in one place and never shipped.

What shipped instead is a stock `sonner` toaster at the top centre with `richColors`. That
renders success in green and errors in red: the publish green principle 12 retired, and a red
that principle 10 reserves for *no copy of this exists anywhere else*. It is called from six
files with no shared rule for when to use it. Meanwhile *Move to trash*, the commonest
reversible act in the app, gives no feedback and no Undo at all.

## Decision

**A toast reports the outcome of an act the author just took in this view. It is the one
surface for Undo. It is not the place for state, progress, or errors the author must still see
after looking away.**

**Use a toast for**

- the outcome of an act just taken: *Moved to trash.*, *Subscription updated.*, *Link copied.*;
- a delayed commit's Undo window (0137, 0158);
- the failure of an act just taken, when the page has nowhere truer to say it:
  *Couldn’t delete … Nothing changed.*

**Do not use a toast for**

- errors about a form or page. They stay inline, where the author will look for them again
  (role `alert`);
- state, such as *On since…*, *Saved · paused.* or *Paused.* Those are status lines;
- run progress. The run occupies the slot its verb left (0077, which refused toast-only);
- anything that needs a decision. That is a dialog, and only for what cannot be walked back
  (0035).

**Anatomy**

- Bottom centre of the content column. One at a time; a new toast replaces the old one, and
  replacing an Undo toast commits its act.
- `--paper`, 1px `--rule` border, radius zero, the floating-layer shadow
  `0 8px 24px rgb(15 20 25 / .06)`. 13.5px `--ink` text, at most 38rem wide.
- **No icon and no colour**, for any outcome. A failure is a sentence starting *Couldn’t*,
  ideally ending with what did not change. There is no success green, no error red and no
  warning yellow (principles 10 and 12).
- At most one action, as bold underlined ink text: **Undo**, **Dismiss**, or a named verb
  (*Open*). Never a pill, and never `--press`.
- Hosted once above the routes, so a toast survives the navigation its own act caused.
- `role="status"`, `aria-live="polite"`. The action is reachable by keyboard.

**Timing**

| Kind | Stays | Rule |
| --- | --- | --- |
| Undo window (delayed commit) | 4 s, then commits and is replaced by the outcome | 2px `--ink` rule drains left to right. Static under reduced motion. Hover or focus pauses it. |
| Undo after the fact (local, reversible act) | 6 s | No rule. Undo reverses the local act. |
| Outcome | 4 s | — |
| Failure | Until dismissed | **Dismiss** |

**Delayed commit or Undo after the fact.** If the act sends something the product cannot take
back, such as a server deletion or an attestation, nothing is sent until the window closes
(0137, 0158). If the act is local and already reversible, it happens at once and Undo reverses
it. *Move to trash* is the second kind.

## Alternatives

- **Every message is a toast.** Refused. Inline errors and status lines are facts about the page
  and have to be there when the author looks back. A toast is gone by then.
- **Keep `sonner`'s rich colours.** Refused: principles 10 and 12.
- **Replace `sonner` with a home-made toaster.** Not needed. `sonner` can be unstyled and
  positioned; the rule is about how it looks and when it is used, not which library draws it.
- **Top centre.** Refused. The studies put it at the bottom, away from the head action slot and
  the verbs that caused it, and the top centre sits on the breadcrumb.

## Consequences

- `App.tsx`: `<Toaster position="bottom-center" />` without `richColors`, styled through
  `toastOptions` to this anatomy. A shared `undoToast({ text, commit, undo, ms })` owns the
  window, the draining rule and pause-on-hover, so call sites don't time it themselves.
- Existing calls convert as they are (same copy, new look), except where noted:
  `BillingSessionContext` (error), `ActivityListItem` (*Publish canceled*),
  `PremiumSubscriptionSection` (one success, two errors), `upload-images` (two errors and a
  `toast.promise`, kept and restyled; the editor is not redesigned, per 0089), and the two copy
  toasts in `quarantine/network`.
- **Move to trash gets an Undo toast** at all eight call sites (the Post, Publication, Identity
  and Portfolio list rows and edit pages): *Moved to trash.* with **Undo**, which removes the
  item from trash.
- Not toast conversions, but the same audit: the three full-panel `bg-danger-soft text-danger`
  error boxes (including the Auto-publish list's) and inline `text-danger` errors stay inline
  and should become ink facts. Red there says *no copy exists* about a failed fetch. The
  Auto-publish list row's `lastError` in `text-danger` is the same case (0153).
