# 0207 — Byline search is not in v1, neither once nor following

- **Status** — Accepted
- **Date** — 2026-10-17
- **Argued in** — no study — decided in review (open question 35)
- **Supersedes** — the *Byline* route of [0197](./0197-portfolio-work-is-added-from-one-field.md)
  (*Two other routes … your byline and your posts*), for v1
- **Extends** — [0089](./0089-compose-elsewhere-rss-is-premium.md), principle 55

## Context

0197 named two routes into a portfolio besides the Add work field: *your byline* and *your posts*.
The byline route lists the bylines found on one site with counts, the author ticks the ones that are
them (principle 79), and the matching pieces arrive as a list to accept. The click-through ran it
once per site. Authory instead follows a byline and imports new pieces as they appear, which is close
to the feed map, the first premium surface (0089, principle 55). Open question 35 asked whether the
one-time search ships in v1 and whether following is premium.

Building it needs a server endpoint that crawls one site for bylines, the confirm-bylines and
choose-pieces screens, and a matching rule that never assigns a namesake's work. None of it is built.
Pasting the links works for any site today and goes through the same machine (Phase 3).

## Decision

**Byline search does not ship in v1, as a one-time search or as following a byline.** A portfolio is
filled from the Add work field (links and dropped files) and from *Your posts*.

- **Add work names one other route:** *your posts*. It does not mention a byline.
- **Following a byline** sits beside the feed map as a premium idea (0089, principle 55). Nothing
  beyond that is decided: not whether it ships, its tier, or how it treats a namesake.
- **When either comes back**, it is a new record that supersedes this one. 0197's byline rules
  (suggestions, never assignments; the author ticks the bylines that are them; results accepted into
  a chosen section) are where it starts.

## Alternatives

- **The one-time search in v1, following later.** Not chosen: it is a crawler and two screens for a
  route that pasting the links already covers.
- **Following a byline as premium now.** Not chosen: it would be a second premium surface before the
  first (the feed map) has shipped.

## Consequences

- Portfolio Phase 5 builds *Your posts* and the polish, without byline search
  ("Spec: Portfolio — sections, clips and saved copies").
- No server endpoint lists bylines; `permapress-api` gains nothing for it.
- Open question 35 is closed for v1. What stays open is whether following ships, and in which tier.
