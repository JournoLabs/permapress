# 0270 — A licence is chosen by answering four questions, and the sentences are the field

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review. Click-through: `permapress-imprint-licence-app.html`
- **Supersedes** — the *Licence* dropdown sketched in the *Record options* report (2026-10-24)
- **Extends** — [0098](./0098-post-details-is-a-guest.md), [0140](./0140-when-is-a-mail-sentence.md),
  [0100](./0100-focus-is-ink-not-seal.md)

## Context

An author can't say what others may do with a post. The *Record options* report put a licence
dropdown on the publication, listing SPDX names. A list of names asks the author to already know
what *CC BY-NC-SA 4.0* means. The four things that tell the Creative Commons licences apart are
questions an author can answer without knowing any of the names.

`@seedprotocol/licensing` is a plan, not a package. Its first phase (L0) is a catalogue of standard
licences with a plain-English deed rendered from each licence's terms
("Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`"). Paid, AI-training and
time-limited licences need counsel-drafted text and come in its second phase (L1).

## Decision

**The licence field is four questions written as two sentences, each question an inline choice.
The answers name one of eight licences, and the licence with its deed sentence prints under the
sentences.**

> Others **may** republish this **with credit to you**, **for any purpose**. They **may change it**.

1. Others **may** / **may not** republish this. *May not* gives **All rights reserved**, and the
   field ends.
2. …**with credit to you** / **with no conditions**. *With no conditions* gives **CC0 1.0**, and
   the field ends.
3. …, **for any purpose** / **but only non-commercially**. This ends the first sentence.
4. They **may change it** / **may change it if they share alike** / **may not change it**.

Questions 3 and 4 give the six CC BY 4.0 licences (`CC-BY-4.0`, `CC-BY-SA-4.0`, `CC-BY-ND-4.0`,
`CC-BY-NC-4.0`, `CC-BY-NC-SA-4.0`, `CC-BY-NC-ND-4.0`). A question made moot by an earlier answer is
not drawn, rather than drawn disabled.

Commercial use comes before changes, and changes get a sentence with its own subject. In one
sentence, with changes first, *may not change it* followed by *but not commercially* reads as a
contradiction. In this order every combination of answers reads as a sentence.

- **Each choice is an inline select, as in 0140's sentence.** The chosen words print in `--ink` 600
  on a 1px `--field` hairline (principle 43), and open the alternatives. Focus thickens the line to
  2px `--ink` (0100). Nothing in the field is blue, because nothing in it is a record yet.
- **Under the sentences:** the short name in `--ink` 600, then the SDK's one-sentence deed in
  `--ink-2`, then *Legal text* in ink, opening the pinned legal text. We write no deed copy.
- **One consequence line**, shown only when the result is an open licence, in 12.5px `--ink-2`:
  *An open licence can't be withdrawn from copies people already have. A later version can carry a
  different one.* This is the only warning in the flow. There is no dialog (principle 20).
- **Where it is drawn:** the publication's new Record section holds the default (0271). The post's
  Details sheet has a **Licence** row: *CC BY 4.0 · from the publication* and **Change**. **Change**
  opens the sentences in place. Once the author answers, the row reads *Set for this post*, and
  **Use the publication's** returns it.
- **A choice is an unpublished change**, like an edited summary. It takes effect at the next
  Publish (0271).

## Alternatives

- **A list of eight names, most to least permissive, each with its deed.** Rejected in review: it
  asks the question the author can't answer (which name) instead of the ones they can.
- **A stepped wizard, one question per screen.** Rejected: changing one answer means stepping
  through all four, and only the result is ever shown, so a return visit starts over. It is a
  second layout for one field (principle 42).
- **A row that opens the questions in a popover.** Rejected: a popover is the wrong size for a
  choice with a consequence that can't be withdrawn.
- **An *Other licence* search over the full SPDX list.** Not now. Software and data licences don't
  fit posts, and anything beyond the eight waits for L1's templates.

## Consequences

- The field is one component, used in the publication's Record section and in post Details.
- The answer-to-licence mapping and the deed sentences come from the SDK catalogue, not from app
  code (handoff asks 4 and 5). Until they ship, the click-through's deed sentences are stand-ins.
- A future AI-training question becomes a fifth sentence when L1 has a licence to point it at.
