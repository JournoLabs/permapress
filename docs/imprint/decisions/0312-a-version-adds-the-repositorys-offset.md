# 0312 — A version is the commit's ancestor count plus the offset its tree carries

- **Status** — Accepted
- **Date** — 2026-12-09
- **Argued in** — no study — decided in review
- **Supersedes** — [0260](./0260-a-version-is-a-commits-ancestor-count.md)’s Decision (the number
  itself); its display, stamping and Seed SDK clauses stand

## Context

[0260](./0260-a-version-is-a-commits-ancestor-count.md) makes a commit's version its ancestor count.
When the code moves to a new public repository, that repository's first commit holds the whole tree
but counts 1. Settings would go from a four-digit version back to single digits, and the Release
values on the issue board, which are versions, would repeat numbers already used.

## Decision

**A commit's version is `git rev-list --count <sha>` plus the whole number in that commit's own
`.version-offset` file, or the bare count when the commit has no such file.**

- `scripts/version <commit>` computes it. `scripts/promote`, `deploy-staging.yml` and
  `scripts/reconcile-issues.mjs` call it in permapress; `scripts/update.sh` calls the API's copy,
  which is the same file.
- The offset is read from the commit being versioned, not from the checkout running the script. A
  commit from before the file existed keeps the number 0260 gave it.
- Each repository has its own offset: the ancestor count of the commit it was first exported from,
  minus 1. The first public commit, which has that commit's tree, then gets that commit's number,
  and every later commit counts on from it.
- The file is written when the repository is first exported, and is never edited or deleted after.

## Alternatives

**Accept the restart.** Nothing to build, but versions go backwards once, and the board's Release
values are no longer unique.

**A constant in each script.** Five copies across two repositories to keep equal, and a constant
in the code applies to every commit, including those that had a plain count before.

**Count deploys instead.** Rejected in 0260 for the same reason: a commit would get different
numbers on staging and production.

## Consequences

Versions keep rising across the move. Changing or deleting `.version-offset` renumbers every commit
after it, so neither ever happens. A repository without the file behaves exactly as under 0260.
`scripts/version` still needs full history; a shallow clone counts wrong without any error.
