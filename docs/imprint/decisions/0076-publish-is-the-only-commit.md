# 0076 — Publish is the only commit

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 14 §12, §14
- **Supersedes** — —

## Context

Shipped edit heads use a fuchsia Publish/Update split that both commits and opens the process UI.
Local-first already patches; a Save control is fiction. Study 14 separates the commit intent from
the run that follows.

## Decision

Publish is the only commit. It is an ink pill in the head action slot. It starts the process; it
is not the process. The label does not become *Update*. When there is nothing to attest, state a
fact (e.g. a date) — never a disabled Publish as the only message. Pending local changes are
expressed by the Publish pill (and optional count), not by a second blue or fuchsia affordance.

## Alternatives

*Update* once attested — refused; every seal is a new record. Disabled Publish as empty state —
refused ([0013](./README.md)).

## Consequences

- Head chrome on identity, publication, and post manage surfaces uses the ink Button primary.
- The run that follows is [0077](./0077-publish-starts-a-run.md).
