# 0220 — A switch is a setting that takes effect when flipped. On is ink

- **Status** — Accepted
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review; click-through
  `prototype/permapress-imprint-support-access-app.html`
- **Supersedes** — —

## Context

Support access ([0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)) and
notification settings ([0221](./0221-notifications-are-settings-and-email.md)) are rows of on/off
settings that save at once. Imprint has no switch, and `packages/app/src/components/ui` has none.
The only on/off control in the system is the ink checkbox, which selects rows (the earlier-items
list) or sets a form value that a later verb commits.

The usual on colours are all taken. Blue means a record (principle 08), green is retired
(principle 12), and `--press` is the page's one verb.

## Decision

**A switch is for a setting that takes effect the moment it is flipped. A checkbox selects things,
or sets a value that a later verb commits.** A switch never sits in a form with a Save.

| part | value |
| --- | --- |
| Track | 34 × 20px, pill radius. Off: 1px `--line` on `--paper`. On: `--ink` fill and border |
| Knob | 14px circle, 2px inset. Off: `--line`. On: `#FFFFFF`, moved 14px right |
| Disabled | Off: `--rule` border, `--field` knob. On: `--field` track and border |
| Focus | 2px `--ink` outline, 2px offset (0100) |
| Motion | knob and track move on `--motion-exit` with `--motion-enter-ease`; nothing moves under reduced motion (0167) |

- **A row is a label, a sentence and the switch.** Label in ink, 14px bold; the sentence under it
  in `--ink-3`, 12.5px, saying what *on* lets happen; the switch on the right, top-aligned. Rows
  are separated by `--rule` hairlines. The switch is `role="switch"` with `aria-checked`,
  labelled by the row's label.
- **The label names the setting, never the state.** No *On*/*Off* text beside the switch.
- **A switch saves when flipped** and reports with a toast (0159). Undo when the change can be
  walked back, which for a switch is nearly always (principle 20). No confirm. If the save fails,
  the switch returns to where it was and the toast says why.
- **A switch that depends on another** is indented 22px under it. While the parent is off it is
  drawn disabled and keeps its own value, so turning the parent back on restores it.
- **A setting the user can't change is a fact, not a disabled switch** (principle 13): the row
  keeps its label and sentence and says *Always sent* or similar in `--ink-3` where the switch
  would be.

## Alternatives

- **On in `--seal`.** Refused: a setting is not a record (principle 08).
- **On in green.** Refused: there is no success green (principle 12).
- **On in `--press`.** Refused: a screen carries one `--press` fill, the page's verb, and a column
  of switches would be several.
- **Ink checkboxes for settings.** Refused: a checkbox reads as a choice a later button commits.
  These take effect immediately, and users expect a switch for that.
- **A confirm before turning off support access.** Refused: the owner can turn it back on, so
  Undo is enough (principle 20).

## Consequences

- `packages/app` gains `components/ui/switch.tsx` and the shared row. Settings is its first user.
- `prototype/permapress-imprint-tokens.html` and the form study should show the switch beside the
  checkbox when next touched.
- No new tokens: every value above is an existing one.
