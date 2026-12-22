# 0335 — The feature is called Re-publish, and is always named with its site

- **Status** — Accepted
- **Date** — 2026-12-19
- **Argued in** — no study — decided in review
- **Supersedes** — 0247, its *No post is republished.* line

## Context

The feature needed a name an author reads as their own work moving, not a system copying data. 0247
already says *No post is republished.* about something else, which would now read as a reference to
it.

## Decision

- **Re-publish** is the name, beside Auto-publish. Its verbs are Publish, Pause, Resume, Try again,
  Release and Cancel the Re-publish. *Migrate*, *import* and *sync* aren't used in author-facing
  text.
- **Every sentence that names the source names the site**: *dated as example.com dates it*, never
  *dated as the source dates it*.
- **0247's line** *No post is republished.* becomes *No post changes.*

## Alternatives

- **Import.** Refused: it describes a file going into a database, not posts going public.

## Consequences

- Supersedes that line of 0247.
