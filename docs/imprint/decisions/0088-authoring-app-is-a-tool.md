# 0088 — The authoring app is a tool; chrome may carry colour

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (daily use of the SPA; composition hypothesis in [0089](./0089-compose-elsewhere-rss-is-premium.md))
- **Supersedes** — the “no colour at all” clause of principle 05; the “buttons are ink” clause of principle 12 and [0001](./README.md); the “ink pill” clause of [0076](./0076-publish-is-the-only-commit.md); study 05’s sentence that an accent may never tint or sit on a control in the app

## Context

Imprint specified chrome so it would lose to a publication mark, a photograph, and the seal. That
was the right rule for a published page, and for an app imagined as a writing room: the frame
disappears so the prose can be the picture.

Daily use of the shipped SPA is not that room. Lists, forms, mapping, and import cleanup are a
tool. Paper-only chrome, ink-only buttons, and accents confined to a 40px mark make wayfinding and
hierarchy fail. Study 06 already named the cost — *a dark rail makes an app feel like a tool
immediately, and this doesn't* — and treated it as acceptable because PermaPress was “selling a
permanent record.” The record is still what we sell. The app that produces it still has to work as
software.

[0086](./0086-marketing-is-the-same-team.md) already split marketing from the reading page for the
same failure mode (“legally correct, soulless”). The SPA never got the equivalent exception.
[0089](./0089-compose-elsewhere-rss-is-premium.md) removes the remaining reason to wait: there will
be no editor study in which to argue a tool palette.

## Decision

**Three surfaces, three colour jobs.**

| Surface | Colour |
| --- | --- |
| Published page | Paper. Principle 06 stands. Prose links stay ink ([0044](./README.md)). |
| Marketing | [0086](./0086-marketing-is-the-same-team.md). May use `--press` once it exists; may not invent an unrecorded hue. |
| Authoring app | A tool treatment. Wash, a product hue, stronger selected states, and publication accents on the current workspace context are legal. |

**What does not move**

- Blue is the seal and the focus ring ([0008](./0008-seal-blue-0f6fde.md), [0011](./0011-reserve-hue-band.md)). Not primary buttons, not selection, not draft, not links.
- No publish green. `#00BA7C` stays retired. No warning yellow. No state in the product is a warning ([0001](./README.md)).
- Red is danger and never travels alone ([0032](./0032-danger-b3261e.md), [0034](./README.md)).
- No dark rail ([0023](./README.md)). No shadows on structure. No full-width accent rail. If two hairlines are within 4px, one of them is still wrong ([0024](./README.md)).
- No fuchsia breadcrumbs ([0025](./README.md)). No `--net-*` second palette ([0026](./README.md)).
- Never flood a banner with a publication accent ([0056](./README.md)).

**What the app may now do**

- Carry **one product hue**, token `--press` (and `--press-soft` for selected / wash). Outside hues 190–225. Not `#00BA7C`, not `#B3261E`, not `--seal`. The hex is a follow-up audit, not a value invented here.
- Use `--press` on **primary actions in the tool** (the commit of a pipeline, New post, Connect, the weighted empty-state action). Quiet actions stay ink and hairline.
- Use a publication accent on the **current workspace context**: nested nav item, mark, list kicker, empty-state mark. Not as a button fill. Not as a page flood.
- Use `--wash` or `--press-soft` for selected / “you are here.” Not `--seal`.

Publish remains the only commit of a snapshot the author is sealing by hand ([0076](./0076-publish-is-the-only-commit.md)). The pill may be `--press`; it is no longer required to be ink.

## Alternatives

- **Keep principle 05 absolute and wait for an editor study.** Rejected: the editor study is not happening ([0089](./0089-compose-elsewhere-rss-is-premium.md)), and the complaint is already true of lists and forms.
- **Restore the dark rail.** Rejected: study 06’s argument still holds. Colour in the tool is not a second ink scale on a black column.
- **Let publication accents become the product hue.** Rejected: they identify a title, they collide across a network, and they must not fill buttons ([0087](./0087-accent-derived-from-seed-uid.md)).
- **A new hue per surface (app, marketing, premium).** Rejected: one product hue, recorded once.

## Consequences

- Principles 05, 12, and 45 change. [0001](./README.md) keeps the green / yellow / link bans; it loses “buttons are ink.”
- Do not ship `--press` until the hex is audited the way [0008](./0008-seal-blue-0f6fde.md) and [0032](./0032-danger-b3261e.md) were: contrast on paper, small type, distance from `--pub-*` and `--danger`. See [`open-questions.md`](../open-questions.md).
- [0086](./0086-marketing-is-the-same-team.md)’s “no seventh brand hue” means no *unrecorded* hue. `--press` is a system token, not a marketing decoration.
- Implementation follows the tokens, not this prose. Do not tint a sidebar in `packages/app` and write the hex down afterwards.
