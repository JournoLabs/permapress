# 0120 — Feed map chrome: labeled sample, Preview on the well, verbs after Map

- **Status** — Accepted; Runs under the map **superseded by [0298](./0298-auto-publish-is-steps-settings-and-the-post.md)** in the redesigned layout (Runs is the Items tab)
- **Date** — 2026-09-20
- **Argued in** — no study — feed map chrome review after 0116–0118
- **Supersedes** — [0117](./0117-sample-is-a-chosen-item.md)’s “previous / next pills + *Sample · title · n of N* in the trigger” chrome; [0118](./0118-save-test-turn-on.md)’s “Save / Run test / Turn on” as a *section* in the page order; [0116](./0116-resolved-wells-name-origin-and-preview.md)’s host Preview strip as shipping chrome (stopgap until the package slot lands still acceptable)
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md), [0116](./0116-resolved-wells-name-origin-and-preview.md), [0117](./0117-sample-is-a-chosen-item.md), [0118](./0118-save-test-turn-on.md)

## Context

0116–0118 specified product content: per-well Preview, a chosen sample, Save / Run
test / Turn on. The React page followed those records literally. The sample became
outline prev/next pills sandwiching a field whose value restated the section name.
Preview became a pill strip under the mapper. Lifecycle verbs sat in Map while
pipeline facts lived under Feed. None of that argued new law — it was chrome left
undrawn. Study 17 already drew the commit as a row after the machine, not a fifth
section. Principle 56 forbids replacing the two-pane mapper for a restyle.

## Decision

**Restyle the feed map chrome. Do not open a new study.**

### Sample field

After Load sample, **Sample** is a labeled hairline on the same measure as Feed URL
(`max-w-xl`, 12.5px semibold `--ink-3` label). The trigger shows the item title only.
A Command list of titles stays (search + selection check in ink). *{n} of {N}* is a
fact under the field. Previous / Next, if kept, are words on that fact line — not
outline pills. Dropping the stepper is legal; the searchable list is the job.
Switching still keeps mappings and re-resolves that item ([0117](./0117-sample-is-a-chosen-item.md)).

### Per-well Preview

Shipping chrome: the word **Preview**, 12.5px, `--ink-3`, top-right of that enriched
source well (same corner targets use for ×). Not a pill. Click must not select the
well for pairing. Extract → 0115 guest of that well’s `extractHtml` (default HTML).
File → 0113 in-place disclosure. A host strip under the mapper remains an acceptable
stopgap until FieldMapper exposes `renderSourceAccessory`; it is not the shipping
design. Do not fork the package or invent a host overlay.

### Lifecycle verbs

The page stays four sections: **Publication → Feed → Map → Runs**. Save, Run test,
and Turn on are the commit of Map — a row after the mapper (and after well Preview),
with no section heading whose only content is buttons. Product verbs from
[0118](./0118-save-test-turn-on.md) stand:

| Verb | Chrome |
| --- | --- |
| **Save** | Quiet outline |
| **Run test** | Quiet outline |
| **Turn on** | Sole `--press` fill, white type |
| **Pause** | Quiet; offered when the pipeline is on (do not also draw Turn on) |

Pipeline facts move here from under the feed URL: *Saved · paused*, *Pipeline on ·
{date}*, *Last test · …*. Feed keeps sample and resolve facts only.

**Disconnect automation** is an account grant, not a map verb. It lives as a sentence
under Runs, not on the commit row. The Feeds list stays a fact (On / Paused); it does
not grow a second Turn on.

## Alternatives

Open study 19 — refused; the laws already exist; this is chrome.
A fifth Pipeline / Save section — refused; a heading whose only content is buttons
(principle 13).
Turn on in PageHeader — refused; invents a document head on a form page (principle 42).
Merge verbs into Runs — refused; the commit must sit next to the work.
Host overlay / MutationObserver for well Preview — refused; wait for the package slot
([0109](./0109-feed-map-is-a-paper-tool.md)).

## Consequences

- Principles 56, 63, and the sample-item / lifecycle rules cite this record for chrome.
- `FeedMapPage` restyles the sample field and moves pipeline facts + Disconnect.
- "Asks for `@seedprotocol/mapping` (study 17 / feed map)" keeps `renderSourceAccessory` and
  specifies Preview as a word, not a pill.
- Study 17’s shipping-target frame may be redrawn; no new prototype file.
