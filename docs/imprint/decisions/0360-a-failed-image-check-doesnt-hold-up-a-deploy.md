# 0360 — A failed image check doesn't hold up a deploy

- **Status** — Accepted
- **Date** — 2026-12-29
- **Argued in** — no study — decided in review
- **Supersedes** — [0187](./0187-promote-runs-off-github.md)'s *its check runs passed*, for one job. The
  rest of its eligibility rule stands.

## Context

`scripts/promote` refuses a commit when the newest run of any check on it hasn't passed. CI now has a job,
`Reader image`, that builds and checks the image someone runs on their own server
([0359](./0359-a-readers-own-server-keeps-pages-as-its-headers-say.md)). `permapress.xyz` doesn't run
that image. The job pulls four base images and starts containers, so it can also fail for reasons
outside this repository, and would then stop a deploy of a site it says nothing about.

## Decision

**`promote` passes over `Reader image`, whether it failed or is still running, and prints its state.**

The job is named in `IGNORED_CHECKS` in `scripts/promote`. Every other check run on the commit must
still pass, required or not.

An image is still never released unchecked: the release workflow runs the same checks on what it
publishes.

## Alternatives

- **Let it block.** Refused: a fix to `permapress.xyz` would wait on a registry or on a file only the
  image uses.
- **Count only the required checks.** Refused: a new job would then be passed over without anyone
  deciding so.
- **Let the job pass when its checks fail** (`continue-on-error`). Refused: a pull request that breaks
  the image would look sound.

## Consequences

- The image can be broken on `main` while `permapress.xyz` runs from it. The next release's checks fail
  until it is fixed.
- A fault in the Reader that only the image's checks find no longer stops a deploy. The Reader's own
  checks, in `Install, test, build` and before a deploy is promoted
  ([0218](./0218-a-site-deploy-renders-its-pages.md)), still do.
