# 0341 — A Re-publish that hasn't ended blocks deleting its Auto-publish, and can be cancelled from any step

- **Status** — Accepted
- **Date** — 2026-12-24
- **Argued in** — no study — decided in review
- **Supersedes** — [0336](./0336-re-publish-is-a-tab-on-auto-publish.md)'s **Delete** clause
- **Extends** — [0158](./0158-delete-auto-publish-is-a-delayed-commit.md),
  [0333](./0333-pause-finishes-cancel-is-a-delayed-commit.md)

## Context

0336 says an Auto-publish can't be deleted while its Re-publish is running or paused. The API
refuses with a 409 for any Re-publish on it that isn't done, cancelled or failed. That adds the
steps before the author approves posts: checking the link, finding posts, reading them, and ready
to choose.

The app follows 0336, so in those steps it offers Delete and the API refuses it. The app then says
*a post is publishing. Try again when it finishes*, the sentence for every 409, and nothing is
publishing. The author also can't clear the way: **Cancel the Re-publish** is drawn only while one
is running or paused.

## Decision

- **What blocks.** An Auto-publish can't be deleted while a Re-publish on it is `verifying`,
  `discovering`, `inspecting`, `ready`, `running` or `paused`. One that is `done`, `cancelled` or
  `failed` doesn't block.
- **What More says.** In every blocking state: *A Re-publish is using this Auto-publish. Cancel it
  on the Re-publish tab first.* It replaces 0336's *A Re-publish is running from this
  Auto-publish.*, which isn't true before approval.
- **Cancel from any step.** The Re-publish tab offers **Cancel the Re-publish** in every blocking
  state, as 0333's delayed commit with **Undo**.
- **A refusal gives its reason.** When the API refuses the delete, the app shows the API's
  sentence. *A post is publishing* is said only when one is.

## Alternatives

- **Block only while running or paused, as 0336 says.** Refused: the Re-publish reads its When, its
  authors and its test from the Auto-publish's map. Deleting that would leave the author's found
  and chosen posts with no map to publish them through.
- **Cancel the Re-publish as part of Delete.** Refused: it would end two things under one verb, and
  drop the posts the author has chosen without saying so.

## Consequences

- The API already refuses in these states and accepts Cancel in all of them. It doesn't change.
- The app changes: the check on the list and on the Auto-publish page, the sentence, Cancel before
  approval, and the refusal toast. Until then it behaves as Context describes.
- Deleting an Auto-publish whose Re-publish was started and left takes two steps, Cancel then
  Delete.
