# Issue tracking

Work in `permapress` and `permapress-api` is tracked as issues in `JournoLabs/permapress`, on the
org board [PermaPress Development](https://github.com/orgs/JournoLabs/projects/4) (project 4,
adopted 2026-11-22). Boards 1 and 2 are closed; board 1 holds the archived repo's issues.

Issues from before the code was public live in a maintainers' repository that is not public. Board
4 holds issues from both. A clone that works on those names the repository once, and the commit
check and board sync below read it from there:

```bash
git config permapress.issuesPrivateRepo <owner/name>
```

`ISSUES_PRIVATE_REPO` does the same for one command. Contributors' clones leave it unset.

A **milestone** is one effort: Handles, Auto-publish, Publications, Portfolio, Licensing, Archive,
Open source. Its progress bar is closed / total issues. An **issue** is one deliverable a user
could notice, usually one plan phase or handoff phase. Internal work (flake fixes, audits, Seed
bumps, handoff replies, test refactors) gets no issue.

## Status

| Status | Means |
| --- | --- |
| Backlog | No approved plan |
| Ready | Plan approved |
| In progress | On a worktree branch |
| In review | Landed on `staging` in either repo |
| Done | On `main` in every repo it touched (so production runs it), its flag on in production; issue closed |

An issue behind a `features.json` flag carries the label `flag:<name>`. It stays In review until
`production` is in that flag's `on` list on `main`.

**Release** is the PermaPress production version (the ancestor count plus the commit's
`.version-offset`, which `scripts/promote` stamps,
[0260](./imprint/decisions/0260-a-version-is-a-commits-ancestor-count.md),
[0312](./imprint/decisions/0312-a-version-adds-the-repositorys-offset.md)) that first ran all of
the issue's work. Add an option on the board when a new version needs one.

**Start date** and **Target date** drive the Roadmap view, and each milestone's due date matches
the last Target date in it. When work slips, move its Target date, and the milestone's due date if
that moves the end.

Starting a branch for an issue: set In progress. After `land` succeeds: set In review. After
promotion with the flag on in production: close the issue and set Done and Release. New work worth
an issue: propose its title and milestone before creating it.

## Commits

Every commit names its issue. In `permapress`, `Refs #N` for work toward an issue and
`Completes #N` on the commit that finishes it. In `permapress-api`, the full form:
`Refs JournoLabs/permapress#N`, since a bare `#N` there is a `permapress-api` issue. Internal work
with no issue carries a `Refs: none` line. Don't use `Fixes`, `Closes` or `Resolves`: GitHub would
close the issue when the commit reaches the default branch, before production runs it.

In a clone with `permapress.issuesPrivateRepo` set, `Refs <owner/name>#N` for that repository
counts too.

`.githooks/commit-msg` in each repo enforces this through `scripts/check-commit-message.mjs`
(the two copies are identical). On rejection it lists the open Ready and In progress issues, best
match for the branch first. Plans and handoffs carry an `Issue:` or `Milestone:` line under the
title, or `Issue: none`.

## Board sync

```sh
node scripts/reconcile-issues.mjs          # dry run
node scripts/reconcile-issues.mjs --apply
```

It reads commits since 2026-11-22 on local and origin branches of both repos (`permapress-api` next
to the main checkout, or `PERMAPRESS_API_DIR`), production deployments, `features.json` on `main`
and `staging`, and issue labels. It moves referenced issues forward, closes Done ones with their
version, never moves one back, and prints what needs a decision.

With `permapress.issuesPrivateRepo` set and an `upstream` remote, commits reachable from
`upstream` are public: their refs name `JournoLabs/permapress` issues, and `upstream/main` is
production. Every other commit's refs name the other repository's issues, which the sync reads too.
Those reach Done only through that repository's own `main` from before the code went public; after
that, set Done by hand.

## Issue text

Issues are public: write about behaviour, API, decision records and docs. Nothing from security
findings, hosting details, credentials, Seed handoff drafts or unsent replies.
