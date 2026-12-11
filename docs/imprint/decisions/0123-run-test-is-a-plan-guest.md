# 0123 — Run test opens a plan guest of the would-be bag

- **Status** — Accepted; **_not sealed_ bar fact and _already sealed_ plan line superseded by [0160](./0160-sealed-leaves-the-copy.md)** (*published*)
- **Date** — 2026-09-23
- **Argued in** — no study — decided in review (Run test showed Page/HTML only)
- **Supersedes** — [0115](./0115-sample-preview-is-a-guest.md)’s “two named views” clause for **Run test**; [0118](./0118-save-test-turn-on.md)’s “show the would-be bag as facts and/or a guest” as an unspecified object
- **Extends** — [0115](./0115-sample-preview-is-a-guest.md), [0118](./0118-save-test-turn-on.md), [0116](./0116-resolved-wells-name-origin-and-preview.md), [0119](./0119-html-is-archival-at-ingest.md), [0122](./0122-feed-map-publishes-the-title.md)

## Context

0118 contracted Run test to apply the map without sealing and to show the would-be bag
as facts and/or a guest. The shipping guest is 0115/0119: **Page** and **HTML** of the
stored `html` fragment. That answers “what would a stranger read?” It does not answer
“what would we write if this machine turns on?”

A page preview is necessary and already specified. It is not a plan. Automation
platforms that must not fire on test (Shopify Flow, Terraform plan) list the writes.
Zapier-style live tests are refused here: a live test would seal, and seals are forever.

0122’s confirm lists publication and identity records Save or Turn on must seal first.
That is a different object. Run test still must not seal.

## Decision

**Run test opens the existing full-viewport guest with four named views. Plan is the
default. The test does not seal.**

| View | Object |
| --- | --- |
| **Plan** (default on Run test) | The would-be bag as facts. Lead: *This test does not seal.* Then: *If you turn the pipeline on, each new item writes a bag like this.* Then two lists: attestations that would be written, Arweave transactions that would be written. |
| **Page** | Stored `html` fragment typeset in Imprint chrome ([0119](./0119-html-is-archival-at-ingest.md)). |
| **HTML** | The same string as mono source. |
| **Sample** | The serialized RSS/Atom item the map was applied to. Not reconstructed from field values. |

Per-well extract Preview stays **Page** / **HTML** only, default HTML
([0116](./0116-resolved-wells-name-origin-and-preview.md)). It does not gain Plan or
Sample.

Honesty on Plan:

- No invented attestation uids or transaction ids.
- No seal, no `--seal`, no *Published*, no Turn on on the guest.
- Counts only when observed from this sample. Sizes only when observed (for example
  UTF-8 length of stored `html`).
- This sample is a new item. The pipeline does not backfill. Typical writes: a **Post**
  seed and a **Version** of that snapshot; one Arweave transaction per blob we would
  upload (`html`, mapped `featureImage` / `audio` / `video`, each publisher `<img>`).
- Publication and bound identities are not listed as writes. Already-sealed names:
  *{names} are already sealed. This test only names them.* Unsealed 0122 drafts:
  *Save or Turn on will publish {names} first. This test does not.*
- Unbound authors remain a sentence ([0122](./0122-feed-map-publishes-the-title.md)).

The bar stays a fact: *From the sample item · {url} · not sealed*. Images still at
the publisher stay a sentence. Close returns to the mapper. *Last test · {title} ·
not sealed* updates on the commit row. A `Tested` run appears under Runs.

An empty `html` field is a fact on Page/HTML, not a reason to refuse Plan.

Until `POST …/pipelines/:uid/test` returns the plan, compose locally from the mapped
sample and say so when the test was local ([0118](./0118-save-test-turn-on.md)).

## Alternatives

Run inspector under Runs — refused; the author pressed a verb next to the map;
sending the answer under the fold is a hunt.
Two-pane source and bag — refused; two-pane is retired on this surface
([0121](./0121-feed-map-is-property-rows.md)).
Confirm modal — refused; a test can be walked back ([0035](./README.md)).
Zapier-style live test — refused; seals are forever.

## Consequences

- Principles 61 and 63 name Plan and Sample on Run test.
- `SamplePageGuest` grows `mode: 'test' | 'extract'`. Extract stays two views.
- `handleRunTest` defaults to Plan. `composeFeedMapTestPlan` is host-owned.
- Sample XML is the item kept from the loaded feed, not a Seed package ask.
- 0122’s confirm is unchanged. Run test still must not seal.
