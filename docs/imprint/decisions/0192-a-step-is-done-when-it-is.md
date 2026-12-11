# 0192 — A first-run step is done when the product can see that it is, never when it is clicked

- **Status** — Accepted
- **Date** — 2026-10-13
- **Argued in** — no study — click-through `prototype/permapress-imprint-onboarding-app.html`
- **Supersedes** — —
- **Extends** — principles 13, 14, 16, 76

## Context

Ghost’s checklist marks a step complete when its row is clicked, and pre-ticks a row the user never
did. That reports progress that did not happen (principle 14). It also forgets everything on a new
device, though the network already knows what this author has published.

## Decision

**Each step is derived from state the app already reads**: a draft exists among the author’s
posts on this device; an account is connected; one of the author’s posts has a real attestation uid.
Nothing about steps is stored. A returning author who connects on a new device finds them done.

**A row’s right column is a fact or an action** (principle 13). The next step the author can take is
the modal’s one `--press` fill. Other possible steps are quiet pills. A step that cannot be taken yet
names where it happens (*In the editor*), never a disabled button. Done rows are facts:
*Draft · {title}*, *Signed in · 0x7a3…e91c*, *Published · {title}*.

**No check marks, no progress bar, no percentage.** A check is the shape the seal exists to avoid
(principle 16). The only number is the steps still waiting, in the sidebar block (principle 76).

## Alternatives

- **Store completion on click** (Ghost). Refused, above.
- **A progress meter.** Refused: the rows already say it, and a meter is a score.

## Consequences

- `useGettingStarted` reads `useItems({ modelName: 'Post', addressFilter: 'owned' })`, the trash and
  `useActiveAccount`. Published is `isValidEasAttestationUid(seedUid)` on any of those posts.
