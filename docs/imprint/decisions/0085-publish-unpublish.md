# 0085 — Publish and Unpublish are the author-facing verbs. Sealed is the internal name for an attested version

- **Status** — Accepted; the “dateline still the attestation timestamp” sentence is **superseded by [0108](./0108-date-published-is-author-dateline.md)**
- **Date** — 2026-09-04
- **Argued in** — no study — decided in review (homepage / marketing pass)
- **Supersedes** — the “Unpublish never appears” clause of [0033](./0033-deletion-vocabulary.md);
  the “reads *Sealed*, not *Published*” sentence of [0045](./0045-the-colophon.md);
  [0022](./README.md)’s retirement of *Published* as a writer-facing state;
  the vocabulary paragraph of [0081](./0081-revoked-is-host-404.md)

## Context

Study 08 banned *Unpublish* because an Arweave transaction cannot be withdrawn. Study 10 then made
the public byline read *Sealed*, so the dateline would name an attestation rather than a CMS row.
Both decisions treated irrevocability — the substrate cannot erase a filing — as the product’s
personality.

That is the wrong fact to lead with. The product promise is **independence**: what you choose to
make public stays reachable without a host you pay, a company that has to survive, or us remaining
friendly. Ghost already has Publish and Unpublish. The difference is that a Ghost instance dies
with the invoice. PermaPress is autonomy, so writers keep those actions.

The host already behaves like Ghost. A revoked seed is a 404 and Seed does not surface it
([0081](./0081-revoked-is-host-404.md)). The copy was forbidden to name the thing the host does.

*Sealed* still names something the product uniquely observes: this version has an attestation.
That is not the same as *live on the host*. A version can be sealed and unpublished. The word
stays in docs and code. It comes off the writer’s everyday chrome.

## Decision

**Author-facing state is Draft / Published.** The commit is **Publish**. Taking the page off the
host is **Unpublish**.

Unpublish revokes the attestation the host and Seed clients read. The public page 404s. Directories
omit it. That is the speech act: *this is not on the site anymore.* It does not claim the bytes
are gone. The confirm states the asterisk once: *This page will come down. A copy of the record
remains on the network.*

**Sealed remains the internal name for an attested version** — types, comments, schema notes,
colophon implementation, anything that must distinguish “this version has a filing” from “the
host is serving it.” It is not a tag on the byline, not a list chip, and not marketing copy.

The public byline reads **Published**, with the dateline still the attestation timestamp
([0045](./0045-the-colophon.md) otherwise stands). The seal glyph still sits against the name
([0006](./0006-seal-not-check.md)); the word *Sealed* is not required for the mark to work.

**Retract** is reserved for a withdrawn document the host still shows. That surface is not built
([open question 6](../open-questions.md)). Until it is, Unpublish is the author verb for revoke.

The rest of [0033](./0033-deletion-vocabulary.md) stands: *Move to trash*, *Delete draft*,
*Remove from this device*.

## Alternatives

- **Keep the Unpublish ban and Sealed as the byline.** Rejected: it makes independence read as a
  trap, and it alienates writers who already have Publish / Unpublish from Ghost and Substack.
- **Use Unpublish in the UI and claim the record is deleted.** Rejected: that is the lie 0033 was
  written to prevent. The verb is allowed; the overclaim is not.
- **Retract as the everyday verb.** Rejected for now: more precise about the network, less familiar,
  and the host behaviour is 404, not a withdrawn page.

## Consequences

- Principle 19 is rewritten. Principles 23 and 51 drop the sentences that forbade *Published* /
  *Unpublish*.
- List chips, empty states, toasts, and error copy say Published / Unpublish. Code and docs that
  mean “has an attestation” keep saying sealed.
- [0018](./README.md)’s contrast rule still applies to whatever tag the list shows — the label is
  now *Published*, still `--ink` on `--seal-soft`.
- [0064](./0064-follow-is-an-attestation.md)’s aside that Unfollow is honest “unlike Unpublish” is
  stale as an argument, not as a Follow decision.
- Marketing that leads with “you cannot take it back” is out of date. Independence, not
  irrevocability. See [0086](./0086-marketing-is-the-same-team.md).
