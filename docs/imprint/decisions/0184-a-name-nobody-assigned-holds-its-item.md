# 0184 — A name nobody assigned holds its item until the author says who it is

- **Status** — Accepted; **Release** (re-run every held item behind a 4-second Undo) **superseded by
  [0248](./0248-a-held-item-publishes-when-asked-one-at-a-time.md)** (the author is asked; one at a time);
  the refusal *Create and publish an identity for an unknown name automatically* **superseded by
  [0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)** (a stand-in, by the owner's choice)
- **Date** — 2026-10-09
- **Argued in** — no study — mockup `prototype/permapress-imprint-feed-map-authors-app.html`
  (steps 5–10, 12)
- **Supersedes** — [0122](./0122-feed-map-publishes-the-title.md)’s readiness clause, *authors either
  unmapped or bound to an identity*, and the sample-author gate in `authorsMapReady`
- **Extends** — [0153](./0153-runs-show-state.md) (the Held row),
  [0140](./0140-when-is-a-mail-sentence.md) (a sentence that lives on the pipeline),
  [0138](./0138-inclusion-at-scale.md) (counts are for what waits on you),
  [0183](./0183-the-authors-lookup-lists-every-name.md)

## Context

[0183](./0183-the-authors-lookup-lists-every-name.md) lists every name the feed holds. It can't list
names the feed hasn't printed yet, and on a shared feed those are most of the people who will ever
write. Sooner or later an item arrives whose author has no entry, and nobody is looking.

Today that item is published with no identity and a raw-string byline. Assigning the person
afterwards changes their next items, not that one. A published version can't change. Any “add the
identity later” that runs after publishing is only a promise about the next post.

The author still has three reasonable intents. *I want to choose every byline.* *Anything unknown
is the house byline.* *I don't care; print the name.* The product shouldn't pick one silently, and
it shouldn't refuse to turn on until every future writer is known.

## Decision

**One sentence under the lookup decides what happens to a name with no entry:**

> When an author isn’t on this list, **[hold the item for me ▾]**.

| Choice | Effect | Fact under the sentence |
| --- | --- | --- |
| **hold the item for me** (default) | The run is **Held** until the name is assigned | *It waits in Runs as Held until you say who wrote it. Nothing is published under a name you haven’t chosen.* |
| **publish it as [identity ▾]** | `authors` is that identity | *The byline is that identity, for good: a published version can’t change. Assigning the real author later changes their next items, not that one.* |
| **publish it with the name only** | `authors` is empty; the archive prints the string | *The byline prints the name from the feed, and the post names no identity, so it won’t appear on anyone’s identity page. Assigning later changes the next items, not that one.* |

- Hold is the default because a wait costs only time, and a wrong byline is permanent.
- The fallback identity may be a draft. It is then in the Save confirm like any other (0122, 0150).
- The choice lives on the pipeline, beside When (0140). It is not in the mapping document.

**Save and Turn on no longer wait on authors.** Save is drawn once there is a named publication and
at least one mapping (0122). Turn on still waits for Save ([0150](./0150-test-and-turn-on-wait-for-save.md)).
Unassigned names block neither, under any choice. The fact under the commit
row says what will happen: *{k} names aren’t assigned yet; their items will be held for you when they
arrive.* The Save confirm (0122) repeats it in one sentence after its list of drafts.

**A held run.** It is 0153's Held row with an author reason:

- Meta: **Held** — *{name} isn’t on the authors list · {date, time}*. Bold ink, no colour.
- Right column: **Assign**, an ink pill, in place of *Try again*. Principle 13 still applies: the
  column holds one thing.
- Assign opens the row in place: *{name}* · *from `{source field}`* · *is* · the 0183 picker. It
  writes the same lookup entry the Map section writes. The authors list also shows the name, first,
  with *Holding {n} item(s)*. Either place releases it.
- The nav item reads *Auto-publish {n}* in `--ink-3`, and the page status adds *{n} item(s) waiting
  for you to say who wrote them.* (0138: counts only for what waits on you).

**Release.** Assigning a held name re-runs the held items with that entry (the existing retry: same
`item_key`, current map, current When; it can never publish twice).

- **To an identity that is already published:** no dialog. A toast, *{name} is {identity}.
  Publishing the held item in 4 seconds.* with **Undo** (principle 20,
  [0137](./0137-inclusion-verbs-and-runs.md)). After that the row goes Preparing… → Published in
  place. The automation grant publishes it, as it would have at arrival.
- **To a new identity:** one paper confirm, *Publish {name}…*, listing the identity, then *Next:
  {item title}, by {name}. Later posts by {name} won’t be held.* and the dollars sentence
  ([0129](./0129-estimate-is-a-fact-beside-publish.md)). Action **Publish {name}**. The wallet signs
  the identity, as 0122 does on the map. The row reads *Publishing {name} · Uploading…*, then the
  grant publishes the item.
- **While paused:** Assign still writes the entry. The row then says *Turn on to publish it.*
  (0153's paused rule; the server refuses retry while off).
- Every other held item with the same string is released by the same entry. The toast counts them.

**Name only, after the fact.** A run published with the name only says so: *by “{string}”, the name
only*. The name's row in the lookup says *{n} item(s) published with the name only*. Assigning it
from then on changes the next items only, and the row says so.

## Alternatives

- **Publish with the name only, silently (today).** Refused. A permanent byline decision the author
  never saw.
- **Block Turn on until every name in the feed is assigned.** Refused. It doesn't cover the names
  that matter most, the ones not in the feed yet, and it turns a large feed into a chore.
- **Create and publish an identity for an unknown name automatically.** Refused. It would publish a
  record in a stranger's name with no one looking (0122 refuses silent publish).
- **Publish now, with the name only, and let the author *attach* the identity later.** Refused. It
  would need a second version of every such post, which is a new record, a second cost, and a
  history that says the byline changed. Hold gets the same outcome with no second version.
- **A notifications centre for held items.** Refused for the same reason as 0138. The nav count is
  the signal for now. See [open question 30](../open-questions.md#30-reaching-an-author-about-a-held-item).

## Consequences

- API: `FeedPipeline` gains `unassigned_author` (`hold` | `as_identity` | `name_only`, default
  `hold`) and `unassigned_author_ref`. They are written by the pipeline PUT and preserved when the
  field is omitted, as `publish_when` is.
- API: `compose_property_bag` checks each item's authors string against `lookup.entries`. On a miss:
  `hold` sets `HELD` with `held_sentence` naming the string, `as_identity` writes the ref, and
  `name_only` proceeds as today. `retry_run` is the release; nothing new publishes a held item.
- API: list held runs by author string, so one assignment can release all of them, and return the
  count for the nav.
- App: `runRowState` gains the author-held kind (**Assign**); `FeedMapPage` gains the sentence, the
  in-row picker, the Undo release and the identity confirm. `authorsMapReady` /
  `authorsUnboundFact` retire in favour of the commit-row fact.
- The planned Turn on gate (0145 in "Spec: Auto-publish — test it before it runs":
  *a current server test with no held item*) must not count a test that would hold only for an
  unassigned author under Hold. That is the choice working, not a broken map. The plan guest says
  *Would hold: {name} isn’t on the authors list.*
- The Held state now carries two kinds of reason: a missing required field (Try again) and an
  unassigned author (Assign). The right column depends on the reason, not just the status.
- Assigning must not pause the pipeline. That is
  [0185](./0185-assigning-a-name-is-not-a-map-edit.md).
- Open questions [30](../open-questions.md#30-reaching-an-author-about-a-held-item),
  [31](../open-questions.md#31-an-item-with-more-than-one-author) and
  [32](../open-questions.md#32-letting-go-of-a-held-item).
