# 0242 — A confirm the page waits on shows its run

- **Status** — Accepted
- **Date** — 2026-10-28
- **Argued in** — no study — decided in review, from the publish feedback click-through
  (`prototype/permapress-imprint-publish-feedback-app.html`)
- **Supersedes** — [0077](./0077-publish-starts-a-run.md)'s refusal of a blocking modal as the run,
  for confirms the page waits on
- **Extends** — [0122](./0122-feed-map-publishes-the-title.md)

## Context

On the feed map, assigning a new identity to a name in a saved feed opens the publish confirm. After
**Publish** the dialog stayed open with both buttons disabled and its labels unchanged until the
run ended. The run's chip updated in the commit row, under the dialog's scrim. A failure closed the
dialog, put the name back to unassigned and printed the error under the Map section. Authors read
it as Publish doing nothing. Save and Turn on with draft records used the same dialog and behaved
the same way.

0077 puts a run in the slot Publish left and refuses a blocking modal for it, because the author
keeps editing while a post publishes. The feed map is different: the pipeline can't name an identity
until it has a uid, and the page can't save until its drafts are published, so the author is
waiting either way. A first attempt kept 0077 and closed the dialog on Publish with the run on the
row. In review it read as unrelated to the dialog the author had just pressed.

## Decision

**When the page can't go on until the act finishes, the confirm that started it stays open and
shows the run, then its result.**

- After the press the title reads *Publishing {name}* (or *Publishing {n} records*) and the verb
  reads *Publishing…*, disabled and `aria-busy`.
- The body shows 0077's steps for the record publishing (Preparing, Uploading, Attesting), then
  the closing write: *Saving the assignment* for an author, *Saving the feed* for Save,
  *Turning on* for Turn on. The step in progress shows its seconds so far. It is a step list, not
  a progress bar: the app can't observe how far an upload or an attestation has got (principle 03).
- With several records the list is labelled *{name} · {i} of {n}*, and each record in the
  dialog's list reads *Published* with the seal once it lands.
- **Success:** the title reads *Published {name}* with the seal, every step is done, and **Done**
  closes the dialog. No toast while the dialog is open.
- **Failure:** the title reads *Couldn't publish {name}*, the failed step is marked with the
  `--fail` icon (0240), and the error is an ink sentence in the dialog. **Try again** reruns from
  the record that failed; records already published keep their uids. **Cancel** undoes what
  cancelling the confirm would have.
- **Cancel goes once the run starts; Hide takes its place.** Hide closes the dialog and the run
  carries on in the commit row's chip (0122). If a hidden run fails, the dialog opens again on the
  failure. A hidden success is reported as before: the toast for an author, the status note for
  Save.

0077 stands where the author keeps working, as with a new version from the editor. Acts that finish
on this device in about a second keep the verb in the progressive (*Deleting…*).

## Alternatives

- **Close the dialog on Publish and put the run on the row.** Prototyped; refused in review. The
  progress appeared away from the dialog that started it.
- **A determinate progress bar.** Refused: it would invent a percentage.
- **Stop instead of Hide.** Not offered here: the closing write needs every record's uid, and a
  stop part-way would leave published records and an unsaved feed with nothing to say about them.

## Consequences

- `FeedMapPublishConfirm` takes the run and draws the three states; `useFeedAuthors` and
  `useFeedMapPersist` keep the dialog open through the run and own its result.
- Errors from these runs no longer go to the page's error line while the dialog is showing.
- The wallet signature, if a flow asks for one, is inside Preparing. A named *Waiting for your
  wallet* step needs Seed to expose that state.
