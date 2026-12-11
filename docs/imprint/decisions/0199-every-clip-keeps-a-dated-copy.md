# 0199 — Every clip keeps a dated saved copy. Until counsel answers, only the author can open it

- **Status** — Accepted; who may open a copy is open question 34
- **Date** — 2026-10-14
- **Argued in** — no study — proposal `prototype/permapress-imprint-portfolio-links.html`; decided in review
- **Supersedes** — —
- **Extends** — principles 13, 14, 25; [0094](./0094-record-is-asked-for.md),
  [0159](./0159-a-toast-reports-what-you-just-did.md)

## Context

Link rot is the problem journalists have with portfolios. Outlets close, redesign or paywall their
archives, and the portfolio's links die with them. Portfolio products die too: Bento.me shut down in
February 2026 and deleted its users' pages; Read.cv and Polywork closed in 2025. Authory keeps a
full-text copy but shows it only to the owner. Journo Portfolio keeps a PDF and lets the owner point
the public link at it. Neither can show when the copy was taken in a way a reader can check.

Showing another outlet's full article on the author's public page is a copyright question, not a
design one.

## Decision

**When a link is added, the product saves a copy and records when it was taken. The copy is stored
with the clip on Arweave at Publish, so the date is part of the record.**

- **What is saved.** For a page: the extracted `html` and its images. For a file (photo, PDF, audio):
  the file itself. For a page that is gone or can't be read: the PDF or screenshot the author drops,
  which becomes the copy.
- **What isn't.** Videos on YouTube and similar players are links only; the sheet says *Link only*.
  A PermaPress post needs no copy; the section pins a version.
- **The author opens a copy** from the item's sheet: *Open*. It reads in the post reading layout
  under one plain line: *Saved from {host} on {date}. The original may have changed since.*
- **Take copy again** adds a new dated copy. The earlier one stays in the record, and the toast says
  so ([0159](./0159-a-toast-reports-what-you-just-did.md)). The product never claims a copy was
  replaced.
- **Readers, until counsel answers:** the card says *Copy saved {date}* as a fact (principle 13) and
  does not link to the copy. Readers see that a copy exists and when; only the author can open it.
  Images and files the author uploaded are not affected: they are the author's own.
- **Saved copy is ink**, never `--seal`. Blue is the record ([0094](./0094-record-is-asked-for.md)),
  not the stored bytes.
- **No dead-link checking.** The product does not probe whether originals still load, and draws no
  *this link is dead* state.

## Alternatives

- **Public copies from day one.** Strongest, and the most legal exposure. Waiting on question 34.
- **No public mention of the copy (Authory).** Refused: the dated copy is what we have that no one
  else does, and saying it exists harms no one.
- **Point the public link at the copy (Journo Portfolio).** Waiting on question 34; it is the same
  question.
- **A broken-link checker (Raindrop).** Refused for now: it means repeatedly probing other people's
  sites and keeping a fact current that we cannot observe at the moment a reader looks (principle 14).
  The saved copy makes it less urgent.
- **Copy embeds too.** Refused: a YouTube page is not the video, and copying the video is the same
  rights question at a larger size.

## Consequences

- Publish cost includes the copies; the estimate beside Publish says so.
- Copies taken before Publish live on the device, like drafts. Nothing leaves the browser before
  Publish.
- If counsel allows public copies, *Copy saved {date}* becomes a link in a new record that supersedes
  this one's reader clause. Nothing else changes.
