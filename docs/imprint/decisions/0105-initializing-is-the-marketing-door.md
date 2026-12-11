# 0105 — The initializing screen is the marketing door, not an Imprint list

- **Status** — Accepted
- **Date** — 2026-09-15
- **Argued in** — no study — decided in review (first-run loading screen after the marketing homepage)
- **Supersedes** — the “always ink on paper” clause of [0053](./0053-wordmark-is-type.md) **for this screen only**; does not supersede [0078](./0078-imprint-ships-light.md) for the tool, lists, or forms

## Context

The Seed / beta initializing screen is the first thing a new user sees after the marketing homepage.
Drawn as an Imprint list — paper, ink, a quiet fact — it is legally correct and a mood drop. The
homepage’s machine layer (`--rec`, `--press` wash, inverted type) is the room they just left.
[0086](./0086-marketing-is-the-same-team.md) already split marketing from the reading page for that
failure mode. The SPA never got the equivalent exception for its door.

[0078](./0078-imprint-ships-light.md) forbids leaking dark into screens that have no dark ground.
That still holds for the tool. This screen is not the tool; it unmounts before the shell.

The PNG logotype at `packages/app/src/assets/img/wordmark.png` is a separate geometric sans, not
Geist. App chrome already sets the name in Geist ([0029](./0029-geist-over-inter.md),
[0091](./0091-chrome-workhorse-is-15.md)). Putting the PNG on the door made the wordmark change
drawing and size between loading and the top bar.

## Decision

**The initializing screen is the marketing machine layer.** Ground is `--rec` (`#140E14`). Atmosphere
is the homepage hero wash: `--press` at 22% alpha, radial, dying before the centre. Type is inverted
ink (`--rec-ink`). The waiting mark may use `--press` at the marketing dark-surface lightness
(`#DF70EE`, `--brand-lit`). No seal blue. No unrecorded hue.

**The wordmark on this screen is Geist**, the same drawing as app chrome, at a display size. It is
not the PNG. It is not recoloured to `--press` or `--seal`.

This is a door. It does not license a dark rail, a dark theme, or `dark:` utilities on lists and
forms. [0078](./0078-imprint-ships-light.md) stands for the shell.

## Alternatives

- **Keep paper.** Rejected in review: first-run is a billboard moment, and paper here feels like a
  specification with the lights on.
- **Restore the old dark splash** (Georgia, unrecorded violet). Rejected: seventh hues, and a
  different wordmark than the product.
- **Use the PNG at chrome size.** Rejected: it is not Geist, and it reads smaller than the type
  mark the chrome already uses.
- **A dark theme for the SPA.** Rejected: [0078](./0078-imprint-ships-light.md). This is one screen
  that unmounts.

## Consequences

- App chrome stays Geist 15px on paper. Public host chrome may keep the PNG until a 0053 follow-up;
  that file is not this decision.
- Copy the machine tokens from `apps/site` marketing CSS. Do not invent a second dark palette in
  the app theme.
