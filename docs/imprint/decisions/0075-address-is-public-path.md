# 0075 — The address field writes the public path

- **Status** — Accepted
- **Date** — 2026-09-02
- **Argued in** — study 14 §09, §14
- **Supersedes** — —

## Context

Publication forms treat `url` as free-text website. Study 11's public page lives at a host path.
Drawing a website field teaches authors the wrong claim.

## Decision

The address field writes the path the public page will live at. It is not a website URL and not a
uid the author has to type. Host prefix is `--ink-3`; the editable segment is mono; one hairline
runs under both. Until `slug` exists in schema, the UI must not pretend a free-text `url` is that
path — either map honestly or leave the field labelled for what it stores today.

## Alternatives

Keep `url` as "website" forever — refused for the public publication page. Silent rename after
Publish — refused; the on-screen address is the claim.

## Consequences

- Schema gap: `slug` on Publication (see `schema-gaps.md`).
- Accent swatches remain six fixed values ([0012](./README.md)); sealing writes the choice.
