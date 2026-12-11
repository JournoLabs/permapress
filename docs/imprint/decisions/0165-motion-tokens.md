# 0165 — Motion has named tokens. Movement decelerates or eases in and out; opacity eases in

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — study 23 §01–§03, §05, §06 (M3, M8); values tuned in review in the §03 tuner
- **Supersedes** — —
- **Extends** — principle 29 (a token is a decision made once)

## Context

Nothing in Imprint decided how things move. Study 23 §01 found five durations (150, 200, 300,
500, 700 ms) and four curves in the app, all library defaults or one-off choices, none named.
Some entrances used `ease-in`, which starts slowly just as the eye arrives. The first case that
needed a rule was rows arriving in a list ([0164](./0164-loading-never-replaces-content.md),
[0166](./0166-rows-make-room-then-fade-in.md)), and tuning it showed that the usual rule,
*entrances decelerate*, is wrong for opacity: an ease-out fade looks fully there after its first
third and then crawls, which reads as a pop.

## Decision

**Durations and curves are tokens in `@permapress/imprint/styles.css`. A raw `duration-*` or
`ease-*` in a component is drift.**

| Token | Value | For |
| --- | --- | --- |
| `--motion-enter` | `320ms` | Layout making room for something arriving |
| `--motion-enter-ease` | `cubic-bezier(0.65, 0, 0.35, 1)` | Its curve |
| `--motion-fade` | `260ms` | Content appearing in place |
| `--motion-fade-ease` | `ease-in` | Its curve |
| `--motion-fade-lead` | `100ms` | A fade that follows a slot opening starts this long before the slot finishes |
| `--motion-stagger` | `160ms` | Between items arriving together |
| `--motion-stagger-budget` | `480ms` | The gaps between staggered items never add up to more than this |

**Curves.**

- **Movement** (position, size, a slot opening): ease in and out for something settling into
  place, as here. Something leaving accelerates.
- **Opacity eases in.** On paper, a row at 30% already reads as present, so an ease-out fade
  arrives early and then spends its time on changes nobody can see. Ease-in spends its time
  where the eye can see it.
- **No overshoot, bounce or spring** (study 23 M5).

Under `prefers-reduced-motion: reduce` every duration token above is `0ms` (0167).

## Alternatives

- **Decelerate (`cubic-bezier(.2,0,0,1)`) for the opening.** Tried in the tuner. It snaps open,
  which the review found abrupt next to a 260 ms fade. Ease-in-out reads as the rows settling.
- **Ease-out fade.** The Material default for entrances. Refused for opacity, above. Tried at up
  to 1 s in the tuner; it still popped at the end.
- **A longer fade (400 ms+) to hide the pop.** Not needed once the curve was ease-in; 260 ms
  is inside the usual 150–300 ms range for fades.
- **No stagger budget; cap at six steps instead.** Tried: six rows took 1.28 s. With the budget,
  three rows keep the full 160 ms and a dozen settle in under a second.
- **Tokens in TypeScript.** Refused. CSS owns them so a media query can zero them; the app reads
  them with `getComputedStyle` where it has to schedule.

## Consequences

- `packages/imprint/styles/tokens.css` defines the tokens and their reduced-motion zeroes.
  `apps/site` gets them too.
- Not decided here, and left in [open question 25](../open-questions.md): a quick token for hover
  colour, the exit token (study 23 suggests ~70% of enter), and the sheet's 500 / 700 ms
  ([0096](./0096-host-footer-is-the-sitemap.md)), which study 23 §07 thinks is too slow.
- Existing raw durations stay until their components are touched; each conversion is small.
