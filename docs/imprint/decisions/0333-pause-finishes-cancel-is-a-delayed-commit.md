# 0333 — Pausing a Re-publish finishes the post publishing; Cancel is a delayed commit

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

A Re-publish runs for hours. The author needs to stop it, briefly or for good, and the server can
stop it too when Premium ends or the Auto-publish key stops working (0222).

## Decision

- **Pause** stops new posts from starting; the one publishing finishes (0248). The status reads
  *Pausing · finishing "{title}"*, then *Paused · {k} of {n} published. Nothing else publishes until
  you resume.* with **Resume**. No confirm, no toast (0159).
- **Cancel the Re-publish** is in More. It is final on the server, so the app holds it 4 s with
  **Undo** (0158) and sends nothing if the page closes first. After it: *Cancelled {time} · {k} of
  {n} published. {m} weren't published.* with **Start a new Re-publish with these {m}**.
- **A server pause says why and what to do**: *Paused {date}: Premium ended. Nothing else publishes
  until it's back and you resume.*, or *Paused: the Auto-publish key isn't active. Set it up again,
  then resume.* with **Set up the key**. A map save pauses it with *Paused: the map changed. Test a
  post with the new map, then resume.*
- **Email.** Notifications has a **Re-publish** switch: *When a Re-publish finishes, or stops
  because the Auto-publish key isn't active.* A pause the author makes sends nothing.

## Alternatives

- **Cancel with a confirm.** Refused: 0158 prefers Undo for an act the app can hold.

## Consequences

- Extends 0158, 0222 and 0248.
- Cancel works without Premium, so a lapsed owner can always stop one.
- *Start a new Re-publish* creates one for the same site with the default selection; the posts
  already published come back as already published.
