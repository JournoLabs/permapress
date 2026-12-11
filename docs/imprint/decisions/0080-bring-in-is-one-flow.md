# 0080 — Bring-in is one HTML import

- **Status** — Accepted
- **Date** — 2026-09-03
- **Argued in** — study 16 §05–§07, §12
- **Supersedes** — —

## Context

URL import and “import from device” were drawn as sibling products. The machine is one pipeline
(HTML → metadata → local `Post`). The device card did not work and did not name a file type. The
URL page was an unlabelled field, a second blue (`focus:border-seal`), a fuchsia button, and a
warning-triangle dialog for a paused fetch.

## Decision

Bring-in is **one flow with two sources**. The URL field is the form. A local HTML file is a
sentence under it.

- Label is **Page URL**, not Address (that word is 0075's public path). Hairline on `--line`.
  Focus ring is the one blue. Helper states the result is a local draft; nothing is sealed.
- Import is an ink pill. Ghost zips, Word, PDF are not offered. The file sentence ships only once
  the reader exists; choosing a file *is* the action and skips Fetching.
- Import starts a **run of a fetch**: Fetching → Extracting → Creating, occupying the slot Import
  just left. Success opens the editor. No “looks good?” step.
- Interrupted is a fact on the form page: *This import didn’t finish. Nothing was saved.*
  **Continue** / **Discard**. No triangle, no modal.

## Alternatives

Two peer cards for URL and file — refused; the machine does not make that distinction.
A generic “from your device” — refused; it overpromises.
Warning dialog for interruption — refused; a paused fetch is not danger.
Keep `/posts/import` as a fuchsia wizard — refused; study 14 atoms apply.

## Consequences

- `PostImportPage` restyles to the form in study 16 §06. Title: *Bring a post in.*
- File import is designed, not built: skip `requestingHtml` when `originalHtml` is supplied.
  Until that actor exists, omit the sentence.
- Failure copy must stay honest about CORS: client `fetch(url)` will fail on most origins.
  Do not paper over that with optimistic helper text.
- Bulk Ghost/WordPress import is a different study, not a smarter file picker on this form.
