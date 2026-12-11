# 0137 — Remove and Leave are runs behind an Undo window; answers are remembered per post and title

- **Status** — Accepted; *Withdraw* and *Cancel* touching host rows only **superseded by
  [0302](./0302-inclusion-and-staff-are-attestation-pairs.md)** (they revoke a first half, behind
  the same Undo window); Leave’s attestation, open question 21, is 0302’s author half
- **Date** — 2026-09-29
- **Argued in** — study 21 §02, §04, §07; review of its click-through
- **Supersedes** — — (narrows study 21’s *Remove from publication* toast and its Accept steps)

## Context

Study 21 treated Accept as a run in a guest, but Remove, also an attestation operation (a revoke),
as a quiet link on every archive row and an instant Undo toast that “reseals”. The toast promised
an instant reversal of an on-chain act. The Accept run was also drawn as Preparing → Uploading →
Attesting, copied from Publish ([0077](./0077-publish-starts-a-run.md)), though Inclusion uploads
nothing. And after a Decline or a Remove, the author’s row went back to *Not submitted* with a live
Submit, so the same piece could be offered to the same title again, forever.

## Decision

- **Accept**, **Agree** and **Accept this version** are runs: **Preparing → Attesting**. There is no
  Uploading step, because Inclusion uploads nothing. Publish of a title or post keeps all three
  steps.
- **Remove from {title}** (owner) and **Leave {title}** (author) are runs behind a four-second Undo
  window. The toast reads *Removing … from The Ledger…* with a draining rule. Undo cancels, and
  nothing was sent. When the window closes, the revoke runs Preparing → Attesting in place on the
  row, then *Removed. The post is still published at /posts/…*.
- **Remove** lives in the archive row’s More menu, not as a text link on every row
  ([0097](./0097-more-opens-a-menu.md)’s list-row kebab).
- **Leave** is the author’s. It needs an author-side attestation that honest clients treat as ending
  Inclusion (open question 21). The author does not have to Unpublish to leave.
- **Decline**, **Withdraw**, **Cancel**, **Not now** touch host rows only. Toast with Undo, as study 21
  drew.
- **Answers are remembered per (post, title).** After a Decline, Remove or Leave, that title is left
  out of that post’s Offer chooser, with the line *{Title} already answered this post, so it is not
  listed.* The author’s row says *Not in {title}* or *Not in a title*, never *Not submitted*.
- **Review shows the piece.** It renders the post as a reader sees it. Its facts are ones the owner
  can use: date published, reading time, when it was offered, and whether this author has a piece
  in the title.

## Alternatives

- **Study 21’s instant toast.** Rejected: “Undo reseals” is a second run pretending to be a click.
- **A dialog for Remove.** Rejected: [0035](./README.md) reserves the dialog for what cannot be
  walked back. A delayed commit can be.
- **Forget answers (study 21).** Rejected: it lets an open title be flooded with one piece, and the
  author’s row misstates what happened.

## Consequences

- The host keeps an answered set per (post seed uid, publication uid). It is a host row, not a record.
- Runs ([0097](./0097-more-opens-a-menu.md)) list Accept, Agree, Remove and Leave alongside Publish.
