# 0160 — *Sealed* leaves author and reader copy. The state is *Published*; the record panel keeps its Sealed row

- **Status** — Accepted
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review (the Posts list tag, and a sweep of every string
  that shows *seal* to a person)
- **Supersedes** — the *Sealed* tag word in [0018](./README.md) (its colour stands); the *not
  sealed* bar fact in [0115](./0115-sample-preview-is-a-guest.md),
  [0116](./0116-resolved-wells-name-origin-and-preview.md) and
  [0123](./0123-run-test-is-a-plan-guest.md); 0123’s *{names} are already sealed* plan line
- **Extends** — [0085](./0085-publish-unpublish.md) (principle 19),
  [0108](./0108-date-published-is-author-dateline.md)

## Context

0085 made *Publish* and *Unpublish* the author-facing verbs and *Sealed* the internal name for an
attested version. The copy never caught up. The Posts list still tags a published post *Sealed*,
the Activity list reports a finished publish as *Sealed*, and about twenty other strings (empty
states, confirm dialogs, field hints, the feed map) tell the author to *seal* things.

Four feed-map records written after 0085 name *not sealed* as the bar fact on the sample and Run
test guests. None of them argues for the word; it reads as the internal term slipping into the copy.
0151 had already moved one of those strings to *published*.

The obvious alternative for the list was to replace the word with the seal mark. Principle 16 rules
that out: attestation is a property of the name and does not go in the right-hand column.

## Decision

**Authors and readers see *Published*, *publish* and *not published*. *Sealed* stays in code, docs
and the one place below.**

- The status tag on a published post reads **Published**, ink on `--seal-soft` as 0018 set. Draft
  is unchanged. The `StateTag` kind is renamed `sealed` → `published` so the default label cannot
  drift back.
- A finished publish run reads **Published** in Activity and publish history.
- No seal mark against the title in authoring-app list rows. Every published post is attested, so
  the mark would repeat the tag on every row, and the row opens the editor rather than the record
  (principle 1).
- The sample and Run test guests say **not published**: *From the sample item · {url} · not
  published*, *Last test · {title} · not published.* This is a negated fact, not the *Published*
  state 0123 keeps off the guest. 0123’s plan line becomes *{names} are already published. This
  test only names them.*
- Public copy follows: the Network page calls a post a permanent document that can appear in more
  than one title (0135).

**Kept:** the record panel’s **Sealed** row on the public post page. 0108 shows two dates there on
purpose: *Published* is the author’s dateline and can be set; *Sealed* is the attestation time and
cannot. Where both appear they need different names, and the reader reaches it through the seal,
where the record can be checked.

## Alternatives

- **The seal mark in place of the word.** Refused: principle 16, and the column holds a fact
  (principle 13).
- **The seal against the title as well as *Published*.** Refused for list rows, above. It stays on
  the post page byline and record panel, where it leads to the record.
- **Keep *not sealed* on the feed-map guests because records name it.** Refused. The records chose
  the guest’s anatomy, not this word, and 0151 had already started the move.
- **Rename the record panel row to *Attested*.** Not taken. *Attested* is no plainer to a reader,
  and 0108’s pairing is settled.

## Consequences

- `StateTag` kind `sealed` → `published` across `PostListItem`, `SeedPublishStatusBadges` and the
  two `quarantine/network` components. `publishStatusLabel('completed')` → *Published*.
- Copy changes in the empty states (Posts, Publications, Portfolios, Identities), the
  date-published field hint (*the time you publish*), the remove-from-device and unpublish
  confirms, the shared *nothing left to attest* tooltip, the publish-status badge titles, and
  the auto-publish turn-on copy.
- `apps/site` Network gateway copy, which also corrects its pre-0135 claim that a post belongs to
  one title.
- Identifiers such as `isSealed`, `unsealedRecords` and the `'sealed'` publish phase are internal and
  do not change.
