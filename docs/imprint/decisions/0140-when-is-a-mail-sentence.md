# 0140 — When is a Mail-style sentence; skip before item_key

- **Status** — Accepted
- **Date** — 2026-09-25
- **Argued in** — study 20 §11
- **Supersedes** — [open question 17](../open-questions.md)
- **Extends** — [0128](./0128-pipeline-id-is-django.md), [0139](./0139-feed-map-is-a-sequence.md)

## Context

0128 already allows many pipelines on one publication, and already said a later
check may skip a run before `item_key` is written. A second feed into the same
title is a second mapping. What the shipping page could not do is name a source
field and a value as a condition of publishing.

Study 20 drew Apple Mail’s If sentences: combine conditions, then one action.
Per-row then plus AND/OR is a logic trap.

## Decision

**One mapping is one feed and one publication.** A second feed is a second
mapping. Whether an item publishes is this sentence, stored on the pipeline,
evaluated before a run exists.

Publish when all or any of these are true: If {source field} {is / is not /
contains / does not contain / is empty / is not empty} {value}. Then publish.
Otherwise do not. The default is all items. The sentence is not drawn until
Only some items.

- Conditions are pipeline-level JSON (`publishWhen`), not a `FieldMapping` edge
  and not a field on `@seedprotocol/mapping`.
- Source field ids are mapper origin ids (`rss-category`). Labels are the RSS
  names from the loaded sample.
- Comparisons are that closed set. Case-insensitive string match. No
  expression language.
- All / any sits once above the list. Then is one clause for the rule.
- Absent or empty conditions mean all items.
- Ingest evaluates the predicate **before** `FeedItemRun` is created. A miss
  writes no row and no `item_key`, so a later When edit can still pick the item
  up. Do not reuse premium-lapse `SKIPPED` for this.
- Run test for the current sample follows the same predicate
  ([0141](./0141-plan-would-skip-when.md)).

## Alternatives

Many titles on one map — refused; the author already has Map a feed.

Then on every row — refused; two skip rows with Any would publish almost
everything.

A graph or formula — refused ([0125](./0125-derive-assemble-are-transforms.md)
already refused that for derive).

Store When inside `mappingDocument` — refused; the map is Seed’s edges. When is
host operational config, like `feedUrl` and `enabled`.

Write a `SKIPPED` run on miss — refused; that would consume `item_key` and
block a later When edit.

## Consequences

- Django `FeedPipeline.publish_when`. SPA draft and write body carry
  `publishWhen`.
- `poll_pipeline` continues past a miss. `/test` returns skipped without
  mapping when this sample fails.
- Open question 17 is closed.
