# 0339 — A release tag goes to the remote for this repository, tried before it is made

- **Status** — Accepted
- **Date** — 2026-12-24
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0324](./0324-promote-uses-the-clones-remote-for-this-repository.md)

## Context

[0324](./0324-promote-uses-the-clones-remote-for-this-repository.md) made promote find this
repository's remote by URL. `scripts/release.js tag` still read `origin/main` and pushed the tag to
`origin`. In a clone whose `origin` is another repository it failed, or could tag the wrong one. It
also made the local tag before pushing, so a refused push left a tag behind that stopped the next
try.

## Decision

- `scripts/public-remote <owner/name>` holds 0324's rule for finding the remote. `scripts/promote`
  and `scripts/release.js tag` both call it.
- It joins `scripts/promote`, `scripts/deploy-vercel` and `scripts/version` as a script that must
  match the remote's `staging` or the commit being promoted.
- `tag` tries its push with `--dry-run`, which runs the clone's `pre-push` hook, before it makes the
  tag.

## Alternatives

- **Copy the function into `release.js`.** Rejected: two copies of the rule that picks where a
  release goes.

## Consequences

- A checkout whose `scripts/public-remote` differs from `staging`'s, or that `staging` lacks, can't
  promote until the change is merged there.
- A clone whose `pre-push` hook refuses tags for this repository still can't release. It now finds
  out before a tag exists.
