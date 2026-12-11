# 0077 — Publish starts a run of a snapshot

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 15 §01–§07, §14
- **Supersedes** — —

## Context

The shipped publish UI opens a side panel with a five-step fuchsia stepper. That conflates the
form, the process, and history, and cannot tell the truth about a failure against a frozen
snapshot while the author keeps editing.

## Decision

Publish starts a **run of a snapshot**. The form is not the run, and the run is not a panel.

- Do not lock the source form; freeze what left; say so. Edits after the press are the **next
  record**, never a patch on the in-flight run.
- The run occupies the slot Publish just left: a chip naming the current step; opening it shows
  the inspector (same component as **Runs** history). No layout shift to a side panel as home.
- Step list is not a progress bar and not a trail of seals. Three author-facing steps:
  **Preparing → Uploading → Attesting**. Collapse bundler/reimbursement into Uploading.
- Failure is a sentence. History is called **Runs**, not mixed Activity with EAS sync.

## Alternatives

Side panel as primary — refused. Blocking modal as the run — refused for the happy path (dialogs
remain OK for irreversible confirms). Toast-only — refused. Five fuchsia steps — refused.

## Consequences

- `SidePanel` is demoted; publish chrome becomes chip + inspector guest.
- `Activity` must separate publish Runs from EAS sync, or park sync elsewhere.
- SDK/product must persist enough snapshot identity that Retry and failure copy stay honest.
