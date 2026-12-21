# 0324 — Promote uses the clone's remote for this repository, whatever it is called

- **Status** — Accepted
- **Date** — 2026-12-21
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0187](./0187-promote-runs-off-github.md), [0190](./0190-main-is-watched-by-a-workflow.md)

## Context

0187's `scripts/promote` reads `origin/staging` and `origin/main` and pushes
`git push origin <sha>:refs/heads/main`. That holds only in a clone whose `origin` is this
repository. A maintainer's clone may carry this repository under another remote name, beside a
remote for something else, and the maintainers want to promote from it rather than keep a second
clone for promotion alone.

Pointed at the wrong remote, promote would check and move the wrong branches. Its GitHub checks
(check runs, the `staging` Deployment, the `production` Deployment it records) already name this
repository by constant, so they were never the problem.

The same clone may also hold copies of `scripts/promote`, `scripts/deploy-vercel` and
`scripts/version` that differ from this repository's. Promote runs the checkout's own copies, by
design, so that a commit from before a script changed still deploys. A changed copy would deploy
production with tooling nobody reviewed here.

## Decision

**Promote finds the remote whose URL is this repository and uses it for every git step. It
refuses to run from a checkout whose deploy scripts this repository hasn't reviewed, and it tries
its push to `main` before it deploys.**

- **The remote.** The one remote whose URL names `JournoLabs/permapress` (or
  `JournoLabs/permapress-api` in that repository): ssh or https, any case, `.git` optional. None,
  or more than one, is a refusal. It is not an option: a remote picked by name could point
  anywhere. In a clone whose `origin` is this repository nothing changes.
- **Eligibility** is 0187's, read from that remote: the commit is on its `staging` or a `hotfix/*`
  branch there, and its `main` is the commit's ancestor. GitHub's compare API must agree that the
  commit is on that branch, so the check rests on the repository and not only on the clone's
  remote-tracking refs.
- **Reviewed tooling.** `scripts/promote`, `scripts/deploy-vercel` and `scripts/version` in the
  checkout must match the remote's `staging` or the commit being promoted. In permapress-api,
  `scripts/promote` must, and the permapress checkout's `scripts/release-gate` must match its own
  remote's `staging`.
- **The push, tried first.** Before the approval prompt promote runs
  `PROMOTE_SHA=<sha> git push --dry-run <remote> <sha>:refs/heads/main`, which runs the clone's
  `pre-push` hook. A hook that would refuse step 5 now stops promote before production changes,
  instead of after.

0172's order, 0187's credentials and hooks and 0190's main guard are unchanged. The main guard
checks the push on GitHub whichever clone made it.

## Alternatives

- **A `--remote` option.** Rejected: one more thing to get wrong at the moment of production
  approval, and a wrong value names a repository this one doesn't check.
- **Keep a separate clone whose `origin` is this repository.** What we did until now. It works, but
  it is a second checkout to keep pulled, and promote ran from whichever copy of its scripts that
  clone held.
- **Run the deploy scripts from the commit being promoted.** Rejected for 0187's reason: a commit
  from before a script existed couldn't deploy.

## Consequences

- Promote runs from any clone that has a remote for this repository, under any name.
- A checkout ahead of the remote's `staging` in `scripts/promote`, `scripts/deploy-vercel` or
  `scripts/version` can't promote until that change is merged here. Changing promote itself means
  merging the change to `staging` before the next promotion uses it.
- A clone whose `pre-push` hook refuses the push to `main` now finds out before the deploy.
- Every promote makes one more GitHub API call (the compare) and one dry-run push.
