# Contributing to PermaPress

## Sign off your commits

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/).
Each commit carries a `Signed-off-by` line with your name and email, which `git commit -s` adds. The
DCO check on pull requests fails a commit without one. There is no CLA.

## Branches

Open pull requests against `staging`. Every change lands there first and deploys to the staging
environment. `main` is the commit production runs and moves only by promotion from `staging`, so
don't target it. Changes from the maintainers arrive as pull requests too and
go through the same CI and review.

## Before you open a pull request

Install the hooks once per clone:

```bash
git config core.hooksPath .githooks
```

The `commit-msg` hook asks each message to name an issue (`Refs #N`) or to say `Refs: none`.
[`docs/issue-tracking.md`](./docs/issue-tracking.md) has the details.

`bun run check` runs the type check, lint and every `test:*` script, as CI does. Tests can't reach
the network: stub the request, or add the host to `scripts/test-network-allowlist.json` with a
reason.

## Decisions

The design rules are in [`docs/imprint/principles.md`](./docs/imprint/principles.md), and the
reasoning behind each value is in [`docs/imprint/decisions/`](./docs/imprint/decisions/). Read both
before changing anything a user sees.

If a principle or decision blocks your change, propose a new decision record in the same pull
request: copy [`TEMPLATE.md`](./docs/imprint/decisions/TEMPLATE.md), take the next number, add its
row to the register in the decisions README, and mark the record it replaces as superseded. Accepted
records are never edited in place.

## Licence

By contributing you agree that your contribution is licensed under the [MIT licence](./LICENSE).
The name and mark are covered separately, in [`TRADEMARK.md`](./TRADEMARK.md).
