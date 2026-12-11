# 0300 — A Publish can lose a licence race inside the indexer's lag, and the run says so afterwards

- **Status** — Accepted for now; flagged for revisiting as [open question 50](../open-questions.md#50-revisit-the-licence-offer-race),
  and put to the SDK in "The licence-offer race: can the SDK close it, and would Seed's users weigh in?"
- **Date** — 2026-11-18
- **Argued in** — no study — decided in review of open question 50. Click-through:
  `permapress-imprint-licence-app.html`, *Publish* with *Run: Lost the race*
- **Supersedes** — —
- **Extends** — [0287](./0287-a-licence-offer-governs-from-its-content-time.md),
  [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md),
  [0295](./0295-a-publish-no-tab-runs-waits-for-the-next-load.md)

## Context

0287 has a Publish attest a licence offer only when the licence in force, read through
`@seedprotocol/query` when the run starts, differs from the post's. That read goes through the EAS
indexer, which lists attestations some seconds after they land. The SDK confirmed the read can't
close the gap ("Reply to the SDK on `@seedprotocol/licensing`").

The race, with the post under CC BY 4.0 in PermaPress:

1. 14:15:58 — another Seed client signed by the same wallet attests a CC0 1.0 offer on the Seed.
2. 14:16:01 — a PermaPress Publish starts and reads the licence in force. The indexer hasn't listed
   the CC0 offer yet, so the read says CC BY 4.0. That matches the post, so the run skips its offer.
3. 14:16:09 — the run attests the new text. The newest offer at or before it is CC0 1.0, so by
   0287 CC0 governs that text.

The author chose CC BY 4.0 and the record says CC0 1.0. When the other licence is more open, as
here, the text stays under it: a later offer governs only text attested after it (0287). Nothing a
reader does can tell this apart from a deliberate change.

The race needs one wallet to change one post's licence from two Seed clients, with different
choices, inside the indexer's lag. PermaPress runs on the same post agree on the licence, because
they read the same post. Nobody has measured the lag.

## Decision

**PermaPress accepts the race for now. A Publish attests no correcting offer. Once the indexer
lists the run's Version attestation, the run resolves that version's licence, and when it isn't the
post's, the inspector says so.**

- **The check reads after the indexer has caught up to the run.** It waits until the indexer lists
  the batch's Version attestation, then calls `getLicense({ seedUid, versionUid, asOf })` with `asOf`
  at that attestation. This assumes the indexer lists attestations in block order, so any earlier
  offer is listed by then; the handoff asks the SDK to confirm it.
- **The inspector's Licence line states what governs and when it was attested.** It names the
  licence in force and the post's, in ink: *This version is published under CC0 1.0. A licence offer
  attested at 14:15:58, seconds before this Publish, governs it, not CC BY 4.0.* The offer's uid is
  `--seal`, as every attestation in the inspector is. Below it: *Publish again to put CC BY 4.0 on
  what you publish next. This version keeps CC0 1.0.*
- **"Another app" is not claimed.** The run knows only that the offer isn't its own; the same author
  in a second tab produces the same record.
- **A run whose tab closes before the check reports nothing in the app** (0295). The record panel and
  the page's head always print the licence that governs, so the record is still correct to read.
- **The next Publish needs nothing new.** By then the read lists the CC0 offer, which differs from
  the post's CC BY, so 0287 attests a CC BY offer for the text that Publish seals.

## Alternatives

- **Attest the offer whenever the newest offer read is younger than a window.** Rejected: the offer
  that causes the race is the one the read can't see, so the age of the newest visible offer says
  nothing about it. A post that has carried CC BY for months skips anyway.
- **Read again after the run and attest a correcting offer.** Rejected: under 0287 an offer governs
  only text attested after it, so a correcting offer can't change the licence of the text just
  sealed. It also overrides the other client's change, which is the newer intent, and the next
  Publish restores the post's licence for later text anyway.
- **Attest an offer on every Publish.** Still rejected, as in 0272 and 0287. It is the only option
  here that closes the race, because an offer in the batch shares the text's time and governs it.
  It costs one attestation per Publish for an answer that rarely changes. This is the first thing
  to reconsider when the question is revisited.
- **Close the lag in the SDK.** Not PermaPress's to build. The SDK could top up the indexer with a
  chain read, or let the executor refuse a batch whose licence changed since the read.
  "The licence-offer race: can the SDK close it, and would Seed's users weigh in?" asks.

## Consequences

- A lost race can leave one Publish's text under a more open licence than the author chose, and that
  can't be undone. This is the cost accepted here.
- Each run that seals text makes one more licence read after the indexer lists its Version, through
  the versioned `getLicense` that 0273 already needs.
- The race becomes observable: the inspector's notice is the signal that it happens. Telemetry or a
  count of notices is not designed; add it with the build if the revisit needs numbers.
- Revisit when any of these happens (open question 50): the SDK answers the handoff or its users
  propose something; a notice is seen in staging or production; or before the licence field's flag
  gains `production`.
- Whether the app's licence field should follow another client's change, instead of restoring the
  post's at the next Publish, is a separate question:
  [open question 51](../open-questions.md#51-should-the-licence-field-follow-another-clients-change).
