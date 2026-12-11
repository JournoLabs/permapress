#!/usr/bin/env node
/**
 * Brings board 4 (JournoLabs project 4) in line with what the commits show (docs/issue-tracking.md).
 *
 * Reads commits since COMMITS_SINCE on local and origin branches of permapress and permapress-api,
 * the PermaPress issues they reference (`Refs #N`, `Completes #N`; `JournoLabs/permapress#N` in
 * permapress-api), production deployments recorded by scripts/promote, and features.json. For each
 * referenced issue the expected status is:
 *
 *   only on unmerged branches                                          In progress
 *   on staging (local or origin) or main in either repo                In review
 *   completed on main, every landed commit on main in its repo, and
 *   its `flag:<name>` label's flag on in production                    Done, Release N, closed
 *
 * main moves only after production runs the commit (0172, 0187), so origin/main is production.
 * Release is the version of the earliest production deployment of permapress that holds all of
 * the issue's permapress commits; for an issue with only permapress-api commits, the latest one.
 *
 * Statuses only move forward. Anything else (an issue missing from the board, a closed issue
 * referenced again, a board status ahead of the commits, a missing number, a Release option the
 * board lacks) is reported and left alone.
 *
 * Usage: node scripts/reconcile-issues.mjs [--apply] [--no-fetch]
 * Without --apply it prints the changes it would make. permapress-api is found next to the main
 * checkout, or at PERMAPRESS_API_DIR.
 *
 * In a clone whose own issues live in another repository (privateIssueRepo() in
 * check-commit-message.mjs), commits reachable from the `upstream` remote are public: their refs
 * name REPO's issues, and main/staging mean upstream's. Every other commit is the clone's own: all
 * its refs name the private repository's issues. Those reach Done only through the clone's own
 * origin/main from before the split, since production now runs the public commits; after the
 * split, a private issue's Done is set by hand.
 */

import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOARD, REPO, fetchBoardItems, parseRefs, privateIssueRepo } from './check-commit-message.mjs'

/** Commits before this date predate issue references and are not read. */
// With no time, git reads a date as that day at the current time of day.
const COMMITS_SINCE = '2026-11-22T00:00'

const STATUSES = ['Backlog', 'Ready', 'In progress', 'In review', 'Done']
const rank = (status) => STATUSES.indexOf(status)
const FLAG_LABEL = /^flag:(.+)$/

/** Evidence and plans key issues as `owner/name#N`. */
export const issueKey = (repo, number) => `${repo}#${number}`
/** `#N` for REPO's issues, `owner/name#N` for another repository's. */
const label = (repo, number) => (repo === REPO ? `#${number}` : issueKey(repo, number))

/**
 * The issues a commit's parsed refs name, as `{ repo, number, completes }`. A public commit's refs
 * are REPO's. A private commit's are the private repository's, except that one made after the
 * split (`afterSplit`: it descends from the public history) names REPO's issues when it writes
 * REPO out in full. Before the split, a full REPO ref named the repository that is now private.
 * With no private repository every ref is REPO's.
 */
export function issueRefs(parsed, { privateRepo, publicCommit, afterSplit = false }) {
  const out = []
  const ownRepo = !privateRepo || publicCommit ? REPO : privateRepo
  for (const n of parsed.refs) {
    const repo = afterSplit && (parsed.qualifiedRefs ?? []).includes(n) ? REPO : ownRepo
    out.push({ repo, number: n, completes: parsed.completes.includes(n) })
  }
  if (privateRepo) {
    for (const n of parsed.privateRefs ?? []) {
      if (out.some((r) => r.repo === privateRepo && r.number === n)) continue
      out.push({ repo: privateRepo, number: n, completes: (parsed.privateCompletes ?? []).includes(n) })
    }
  }
  return out
}

/**
 * Whether production has the flag on. A flag on main decides; one only on staging is not on yet;
 * one in neither file was removed after it shipped (AGENTS.md, Feature flags).
 */
export function flagLive(name, mainFeatures, stagingFeatures) {
  if (mainFeatures && name in mainFeatures) return mainFeatures[name].on.includes('production')
  if (stagingFeatures && name in stagingFeatures) return false
  return true
}

/**
 * @param e { onBranch, inReview, completedLive, allLive, release }
 * @param flagsOn whether every flag the issue is labelled with is on in production
 */
export function expectedStatus(e, flagsOn = true) {
  if (e.completedLive && e.allLive && flagsOn && e.release) return 'Done'
  if (e.inReview) return 'In review'
  if (e.onBranch) return 'In progress'
  return null
}

/**
 * @param issues   [{ repo, number, state: 'OPEN'|'CLOSED', status, release, itemId, flags: string[] }]
 * @param evidence Map<issueKey, { onBranch, inReview, completedLive, allLive, release }>
 * @param flagOn   (name) => boolean
 * @returns {{ changes: { repo, issue, itemId, setStatus?, setRelease?, close? }[], reports: string[] }}
 */
export function planChanges(issues, evidence, flagOn = () => true) {
  const byKey = new Map(issues.map((i) => [issueKey(i.repo ?? REPO, i.number), i]))
  const changes = []
  const reports = []
  const parseKey = (key) => {
    const at = key.lastIndexOf('#')
    return { repo: key.slice(0, at), n: Number(key.slice(at + 1)) }
  }
  const sorted = [...evidence].sort((a, b) => {
    const x = parseKey(a[0])
    const y = parseKey(b[0])
    return x.repo === y.repo ? x.n - y.n : x.repo === REPO ? -1 : y.repo === REPO ? 1 : x.repo.localeCompare(y.repo)
  })

  for (const [key, e] of sorted) {
    const { repo, n: number } = parseKey(key)
    const name = label(repo, number)
    const issue = byKey.get(key)
    if (!issue) {
      reports.push(`${name} is not an issue in ${repo} (a pull request, or no such number); commits reference it.`)
      continue
    }
    const offFlags = (issue.flags ?? []).filter((f) => !flagOn(f))
    const expected = expectedStatus(e, offFlags.length === 0)
    if (!expected) continue
    if (expected === 'In review' && e.completedLive && e.allLive && offFlags.length) {
      reports.push(`${name} is on main but waits for flag ${offFlags.join(', ')} in production.`)
    }

    if (issue.state === 'CLOSED') {
      if (expected !== 'Done') {
        reports.push(`${name} is closed, but commits not yet in production reference it (${expected}). Not reopened.`)
      }
      continue
    }
    if (!issue.itemId) {
      reports.push(`${name} has commits (${expected}) but is not on board ${BOARD.number}.`)
      continue
    }

    const change = { repo, issue: number, itemId: issue.itemId }
    if (rank(expected) > rank(issue.status)) change.setStatus = expected
    else if (rank(expected) < rank(issue.status)) {
      reports.push(`${name} is ${issue.status} on the board; the commits show ${expected}. Left as is.`)
    }
    if (expected === 'Done') {
      if (issue.release !== e.release) change.setRelease = e.release
      change.close = `Live in production, version ${e.release}.`
    }
    if (Object.keys(change).length > 3) changes.push(change)
  }
  return { changes, reports }
}

/**
 * Version of the earliest deployment (oldest first) that holds the commit, or null.
 * @param deployments [{ sha, version }] oldest first
 */
export function releaseFor(commit, deployments, isAncestor) {
  return deployments.find((d) => isAncestor(commit, d.sha))?.version ?? null
}

// ---- I/O ----

const rootDir = path.join(fileURLToPath(new URL('.', import.meta.url)), '..')
const run = (cwd, cmd, args) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })

const ancestorCache = new Map()
const isAncestorIn = (cwd) => (commit, ref) => {
  const key = `${cwd}\0${commit}\0${ref}`
  if (!ancestorCache.has(key)) {
    let yes = true
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', commit, ref], { cwd, stdio: 'ignore' })
    } catch {
      yes = false
    }
    ancestorCache.set(key, yes)
  }
  return ancestorCache.get(key)
}

function apiDir() {
  if (process.env.PERMAPRESS_API_DIR) return process.env.PERMAPRESS_API_DIR
  const common = path.resolve(rootDir, run(rootDir, 'git', ['rev-parse', '--git-common-dir']).trim())
  return path.join(path.dirname(common), '..', 'permapress-api')
}

/** Whether a clone has the `upstream` remote, which makes its own history private. */
function hasUpstream(cwd) {
  try {
    run(cwd, 'git', ['remote', 'get-url', 'upstream'])
    return true
  } catch {
    return false
  }
}

function readCommits(cwd, qualified, privateRepo) {
  const upstream = privateRepo && hasUpstream(cwd)
  const remotes = upstream ? ['--remotes=origin', '--remotes=upstream'] : ['--remotes=origin']
  const since = `--since=${COMMITS_SINCE}`
  const publicSet = upstream ? new Set(run(cwd, 'git', ['rev-list', '--remotes=upstream', since]).split('\n').filter(Boolean)) : null
  // Private commits made after the split: those that descend from a root of the public history.
  const roots = upstream ? run(cwd, 'git', ['rev-list', '--max-parents=0', '--remotes=upstream']).split('\n').filter(Boolean) : []
  const afterSet = new Set(
    roots.length
      ? run(cwd, 'git', ['rev-list', '--ancestry-path', '--branches', ...remotes, since, ...roots.map((r) => `^${r}`)])
          .split('\n')
          .filter(Boolean)
      : [],
  )
  const out = run(cwd, 'git', ['log', '--branches', ...remotes, since, '--format=%H%x1f%B%x1e'])
  return out
    .split('\x1e')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [hash, message] = r.split('\x1f')
      const publicCommit = !upstream || publicSet.has(hash)
      const issues = issueRefs(parseRefs(message, { qualified, privateRepo }), { privateRepo, publicCommit, afterSplit: afterSet.has(hash) })
      return { hash, publicCommit: publicCommit || !privateRepo, upstream, issues }
    })
    .filter((c) => c.issues.length > 0)
}

/**
 * A repository's production deployments, oldest first: [{ sha, version }]. Early promotes didn't
 * write the version into the description; scripts/version works it out from the commit (0260, 0312).
 */
function productionDeployments(repo) {
  const out = run(rootDir, 'gh', [
    'api', '--paginate', `repos/${repo}/deployments?environment=production&per_page=100`,
    '--jq', '.[] | [.sha, .description] | @tsv',
  ])
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, description] = line.split('\t')
      let version = description.match(/version (\d+)/)?.[1] ?? null
      if (!version) {
        try {
          version = run(rootDir, path.join(rootDir, 'scripts/version'), [sha]).trim()
        } catch {
          version = null
        }
      }
      return { sha, version }
    })
    .filter((d) => d.version)
    .reverse()
}

/**
 * @param deploymentsFor (repo) => deployments of that repository, oldest first. Public commits
 *   count REPO's; a private commit counts the private repository's, from before the split.
 */
function gatherEvidence(repos, deploymentsFor, privateRepo) {
  const evidence = new Map()
  for (const { cwd, qualified, web } of repos) {
    const isAncestor = isAncestorIn(cwd)
    for (const c of readCommits(cwd, qualified, privateRepo)) {
      // In a clone with an upstream remote, public commits run in production from upstream/main.
      const remote = c.publicCommit && c.upstream ? 'upstream' : 'origin'
      const deployments = deploymentsFor(c.publicCommit ? REPO : privateRepo)
      const live = isAncestor(c.hash, `${remote}/main`)
      const landed = live || isAncestor(c.hash, 'staging') || isAncestor(c.hash, `${remote}/staging`)
      const release = live ? (web ? releaseFor(c.hash, deployments, isAncestor) : (deployments.at(-1)?.version ?? null)) : null
      for (const ref of c.issues) {
        const key = issueKey(ref.repo, ref.number)
        const e = evidence.get(key) ?? { onBranch: false, inReview: false, completedLive: false, allLive: true, releases: [] }
        e.onBranch ||= !landed
        e.inReview ||= landed
        e.completedLive ||= live && ref.completes
        if (landed) {
          e.allLive &&= live
          e.releases.push({ web, release })
        }
        evidence.set(key, e)
      }
    }
  }
  // An issue's release is the latest of its commits' releases; web commits decide when it has any.
  for (const e of evidence.values()) {
    const web = e.releases.filter((r) => r.web)
    const counted = web.length ? web : e.releases
    e.release = counted.length && counted.every((r) => r.release)
      ? String(Math.max(...counted.map((r) => Number(r.release))))
      : null
    delete e.releases
  }
  return evidence
}

function readFeatures(ref) {
  try {
    return JSON.parse(run(rootDir, 'git', ['show', `${ref}:features.json`]))
  } catch {
    return null
  }
}

/**
 * Issues of each repository with their board 4 fields.
 * @param repos  owner/name of each repository to read
 * @param gh     runs gh with these arguments and returns its stdout (tests stub it)
 * @param board  board items (fetchBoardItems), read from board 4 when not given
 */
export function readIssues(repos, { gh = (args) => run(rootDir, 'gh', args), board } = {}) {
  const items = new Map((board ?? fetchBoardItems({ repos })).map((i) => [issueKey(i.repo, i.number), i]))
  return repos.flatMap((repo) =>
    JSON.parse(gh(['issue', 'list', '--repo', repo, '--state', 'all', '--limit', '1000', '--json', 'number,state,labels'])).map((i) => {
      const item = items.get(issueKey(repo, i.number))
      return {
        repo,
        number: i.number,
        state: i.state,
        status: item?.status ?? null,
        release: item?.release ?? null,
        itemId: item?.itemId ?? null,
        flags: i.labels.map((l) => l.name.match(FLAG_LABEL)?.[1]).filter(Boolean),
      }
    }),
  )
}

function boardFields() {
  const { fields } = JSON.parse(
    run(rootDir, 'gh', ['project', 'field-list', String(BOARD.number), '--owner', BOARD.owner, '--format', 'json']),
  )
  const field = (name) => {
    const f = fields.find((x) => x.name === name)
    return { id: f.id, options: new Map(f.options.map((o) => [o.name, o.id])) }
  }
  return { status: field('Status'), release: field('Release') }
}

function setOption(itemId, field, optionId) {
  run(rootDir, 'gh', ['project', 'item-edit', '--id', itemId, '--project-id', BOARD.id, '--field-id', field.id, '--single-select-option-id', optionId])
}

function main() {
  const apply = process.argv.includes('--apply')
  const repos = [{ cwd: rootDir, qualified: false, web: true }]
  const api = apiDir()
  if (existsSync(api)) repos.push({ cwd: api, qualified: true, web: false })
  else console.log(`needs a decision: permapress-api not found at ${api}; set PERMAPRESS_API_DIR. Read permapress only.`)

  const privateRepo = privateIssueRepo()
  if (!process.argv.includes('--no-fetch')) {
    for (const { cwd } of repos) {
      run(cwd, 'git', ['fetch', 'origin', '--quiet'])
      if (privateRepo && hasUpstream(cwd)) run(cwd, 'git', ['fetch', 'upstream', '--quiet'])
    }
  }

  // Production's flags are on the public repository's main.
  const remote = privateRepo && hasUpstream(rootDir) ? 'upstream' : 'origin'
  const mainFeatures = readFeatures(`${remote}/main`)
  const stagingFeatures = readFeatures(`${remote}/staging`)
  const flagOn = (name) => flagLive(name, mainFeatures, stagingFeatures)

  const deployments = new Map()
  const deploymentsFor = (repo) => {
    if (!deployments.has(repo)) deployments.set(repo, productionDeployments(repo))
    return deployments.get(repo)
  }
  const issueRepos = privateRepo ? [REPO, privateRepo] : [REPO]
  const { changes, reports } = planChanges(readIssues(issueRepos), gatherEvidence(repos, deploymentsFor, privateRepo), flagOn)
  const fields = changes.length ? boardFields() : null

  for (const c of changes) {
    const parts = []
    if (c.setStatus) parts.push(`status → ${c.setStatus}`)
    if (c.setRelease) parts.push(`Release → ${c.setRelease}`)
    if (c.close) parts.push('close')
    if (c.setRelease && !fields.release.options.has(c.setRelease)) {
      reports.push(`${label(c.repo, c.issue)}: board ${BOARD.number} has no Release option ${c.setRelease}. Add it on the board, then rerun.`)
      continue
    }
    console.log(`${apply ? '' : '[dry run] '}${label(c.repo, c.issue)}: ${parts.join(', ')}`)
    if (!apply) continue
    if (c.setStatus) setOption(c.itemId, fields.status, fields.status.options.get(c.setStatus))
    if (c.setRelease) setOption(c.itemId, fields.release, fields.release.options.get(c.setRelease))
    if (c.close) {
      // Board 4's workflow closes an issue set to Done, and `gh issue close --comment` on a closed
      // issue drops the comment, so the comment goes first.
      run(rootDir, 'gh', ['issue', 'comment', String(c.issue), '--repo', c.repo, '--body', c.close])
      run(rootDir, 'gh', ['issue', 'close', String(c.issue), '--repo', c.repo])
    }
  }
  if (changes.length === 0) console.log(`Board ${BOARD.number} matches the commits.`)
  for (const r of reports) console.log(`needs a decision: ${r}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
