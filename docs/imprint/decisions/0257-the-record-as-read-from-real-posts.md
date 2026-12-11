# 0257 — What real records changed in the panel, history and diff

- **Status** — Accepted
- **Date** — 2026-10-30
- **Argued in** — no study — decided while building 0252–0256 against posts on OP Sepolia
- **Supersedes** — grouping by identical `at` in [0253](./0253-a-history-row-is-a-publish.md); the
  arrival line in [0256](./0256-the-original-page-is-the-authors-citation.md);
  *Show the whole post* in [0254](./0254-a-diff-is-ink.md); Inclusion rows and the *Shown here* tag
  in [0252](./0252-the-record-panel-is-one-timeline.md) and 0253, until the host reads Inclusions

## Context

0252–0256 were written from Query's types and a mock. Reading real posts through
`getSeed(uid, { include: 'changelog', changelog: { granularity: 'property' } })` showed:

- One Publish's property attestations span up to three seconds, so no two share a time reliably.
  A body patch on the test post came 327 seconds after the first Publish, under the same version uid.
- `html` and `feature_image` hold the uid of an Html or Image seed, not an Arweave transaction.
- Nothing on a Post records how it arrived. `importUrl` is set the same way by bring-in and by a
  feed map.

## Decision

- **A Publish ends at** a gap of more than 60 seconds, a property attested twice, or a new Version.
  Its `at` is its last attestation, so `asOf` reads all of it.
- **Transactions come from the Html and Image seeds,** read in one `getSeeds` without bodies. A
  Publish that left the body alone keeps the transaction before it.
- **The panel says *Cited by the author.* and *Came from {host}*.** It does not say imported or
  auto-published: the record can't tell them apart (principle 14).
- **Each run of unchanged paragraphs folds on its own `<details>`.** One *Show the whole post*
  control would need script.
- **Copy is drawn hidden** and shown by a small host script, so a page without it offers nothing it
  can't do.
- **A version page's canonical is the post.**
- **Inclusions are not printed yet.** `apps/site` doesn't read them. Their rows join the timeline
  when it does.
- **0255's setting isn't built.** Earlier versions show on every post until its storage is decided.
- **`--ink` on a `--field` band** measures 11.5:1, and a removed word in `--ink-3` on paper 4.59:1.

## Alternatives

- **A shorter gap.** Rejected: runs attest in batches, and a slow run would split into rows. An
  author who publishes twice inside a minute gets one row unless the same property changed, which
  splits it anyway.
- **Read each row with `asOf` to get its transactions.** Rejected: one read per row on every post
  page, where the storage seeds take one.

## Consequences

- A post page gains two EAS reads, the changelog and the storage seeds. Neither touches Arweave. A
  failure prints the head with today's Version and Body rows.
- A link target swapped behind the same words still shows no change (0254).
- Old posts on earlier schemas carry `storage_transaction_id` on the post. They get rows but no
  Body link, and the row reads *Changed the record* where no known property changed.
