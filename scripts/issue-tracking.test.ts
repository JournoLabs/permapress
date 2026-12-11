// docs/issue-tracking.md: the commit-msg check and the board 4 reconciler.
import { expect, test } from 'bun:test'
import { checkCommitMessage, parseRefs, suggestIssues } from './check-commit-message.mjs'
import { expectedStatus, flagLive, issueRefs, planChanges, readIssues, releaseFor } from './reconcile-issues.mjs'

test('refs count only after a keyword, and lists of them all count', () => {
  expect(parseRefs('feat: x\n\nRefs #12, #14 and #15').refs).toEqual([12, 14, 15])
  expect(parseRefs('Completes JournoLabs/permapress#9').completes).toEqual([9])
  expect(parseRefs('ink is #111, see #4').refs).toEqual([])
  expect(parseRefs('Refs JournoLabs/permapress-api#3').refs).toEqual([])
})

test('qualified mode leaves bare refs out and reports them', () => {
  const r = parseRefs('Refs #41\nRefs JournoLabs/permapress#7', { qualified: true })
  expect(r.refs).toEqual([7])
  expect(r.bare).toEqual([41])
})

test('a commit needs a ref or Refs: none', () => {
  expect(checkCommitMessage('feat: x').ok).toBe(false)
  expect(checkCommitMessage('feat: x\n\nRefs #3').ok).toBe(true)
  expect(checkCommitMessage('chore: x\n\nRefs: none').ok).toBe(true)
  expect(checkCommitMessage('Merge branch staging').skipped).toBe(true)
  expect(checkCommitMessage('feat: x\n# Refs #3 in a comment').ok).toBe(false)
  expect(checkCommitMessage('feat: x\n\nRefs #3', { qualified: true }).ok).toBe(false)
})

test('closing keywords pass with a warning and count as completing', () => {
  const r = checkCommitMessage('fix: x\n\nFixes #5')
  expect(r.ok).toBe(true)
  expect(r.warnings[0]).toContain('Completes #5')
  expect(parseRefs('Fixes #5').completes).toEqual([5])
})

test('branch words pick the matching issue first', () => {
  const issues = [
    { number: 1, title: 'Owners manage publication identities' },
    { number: 2, title: 'Handles on identity pages' },
  ]
  expect(suggestIssues('feat/handles-pages', issues).map((i) => i.number)).toEqual([2])
})

test('a flag on main decides; only on staging is off; in neither is shipped', () => {
  const main = { a: { on: ['staging', 'production'] }, b: { on: ['staging'] } }
  const staging = { ...main, c: { on: ['staging'] } }
  expect(flagLive('a', main, staging)).toBe(true)
  expect(flagLive('b', main, staging)).toBe(false)
  expect(flagLive('c', main, staging)).toBe(false)
  expect(flagLive('gone', main, staging)).toBe(true)
})

const live = { onBranch: false, inReview: true, completedLive: true, allLive: true, release: '1190' }

test('status follows where the commits are', () => {
  expect(expectedStatus({ onBranch: true, inReview: false, completedLive: false, allLive: true, release: null })).toBe('In progress')
  expect(expectedStatus({ onBranch: true, inReview: true, completedLive: false, allLive: false, release: null })).toBe('In review')
  expect(expectedStatus(live)).toBe('Done')
  expect(expectedStatus({ ...live, allLive: false })).toBe('In review')
  expect(expectedStatus(live, false)).toBe('In review')
})

test('release is the earliest deployment holding the commit', () => {
  const deployments = [{ sha: 'a', version: '1180' }, { sha: 'b', version: '1186' }]
  const holds = (commit: string, sha: string) => sha === 'b' || commit === 'early'
  expect(releaseFor('early', deployments, holds)).toBe('1180')
  expect(releaseFor('late', deployments, holds)).toBe('1186')
  expect(releaseFor('late', [], holds)).toBe(null)
})

test('plans move forward, close Done issues and report the rest', () => {
  const R = 'JournoLabs/permapress'
  const issues = [
    { repo: R, number: 1, state: 'OPEN', status: 'Ready', release: null, itemId: 'i1', flags: [] },
    { repo: R, number: 2, state: 'OPEN', status: 'In review', release: null, itemId: 'i2', flags: ['handles'] },
    { repo: R, number: 3, state: 'OPEN', status: 'Done', release: null, itemId: 'i3', flags: [] },
    { repo: R, number: 4, state: 'OPEN', status: null, release: null, itemId: null, flags: [] },
  ]
  const evidence = new Map([
    [`${R}#1`, live],
    [`${R}#2`, live],
    [`${R}#3`, { ...live, completedLive: false, release: null }],
    [`${R}#4`, live],
    [`${R}#9`, live],
  ])
  const { changes, reports } = planChanges(issues, evidence, (f) => f !== 'handles')
  expect(changes).toEqual([
    { repo: R, issue: 1, itemId: 'i1', setStatus: 'Done', setRelease: '1190', close: 'Live in production, version 1190.' },
  ])
  expect(reports.some((r) => r.includes('#2') && r.includes('flag handles'))).toBe(true)
  expect(reports.some((r) => r.includes('#3 is Done'))).toBe(true)
  expect(reports.some((r) => r.includes('#4') && r.includes('not on board'))).toBe(true)
  expect(reports.some((r) => r.includes('#9 is not an issue'))).toBe(true)
})

// A private clone names its issue repository in git config or ISSUES_PRIVATE_REPO; public code
// never names it, so these tests use a made-up one.
const PRIV = 'JournoLabs/example-private'

test('refs to the private issue repository are listed apart', () => {
  const r = parseRefs('feat: x\n\nRefs JournoLabs/example-private#12', { privateRepo: PRIV })
  expect(r.privateRefs).toEqual([12])
  expect(r.refs).toEqual([])
  expect(parseRefs('Completes JournoLabs/example-private#3', { privateRepo: PRIV }).privateCompletes).toEqual([3])
  expect(parseRefs('Refs JournoLabs/example-private#12').privateRefs).toEqual([])
})

test('a ref to the private issue repository passes the commit-msg check', () => {
  expect(checkCommitMessage('feat: x\n\nRefs JournoLabs/example-private#12', { privateRepo: PRIV }).ok).toBe(true)
  expect(checkCommitMessage('feat: x\n\nRefs JournoLabs/example-private#12', { privateRepo: PRIV, qualified: true }).ok).toBe(true)
  expect(checkCommitMessage('feat: x\n\nRefs JournoLabs/example-private#12').ok).toBe(false)
})

test('a public commit refs public issues; a private commit refs only private ones', () => {
  const parsed = parseRefs('Refs #4\nCompletes JournoLabs/permapress#5\nRefs JournoLabs/example-private#6', { privateRepo: PRIV })
  expect(issueRefs(parsed, { privateRepo: PRIV, publicCommit: true })).toEqual([
    { repo: 'JournoLabs/permapress', number: 4, completes: false },
    { repo: 'JournoLabs/permapress', number: 5, completes: true },
    { repo: PRIV, number: 6, completes: false },
  ])
  expect(issueRefs(parsed, { privateRepo: PRIV, publicCommit: false })).toEqual([
    { repo: PRIV, number: 4, completes: false },
    { repo: PRIV, number: 5, completes: true },
    { repo: PRIV, number: 6, completes: false },
  ])
  // A private commit made after the split may name a public issue in full; its bare refs stay private.
  expect(issueRefs(parsed, { privateRepo: PRIV, publicCommit: false, afterSplit: true })).toEqual([
    { repo: PRIV, number: 4, completes: false },
    { repo: 'JournoLabs/permapress', number: 5, completes: true },
    { repo: PRIV, number: 6, completes: false },
  ])
  // With no private repository configured, everything is the public one (as before the split).
  expect(issueRefs(parseRefs('Refs #4'), { privateRepo: null, publicCommit: false })).toEqual([
    { repo: 'JournoLabs/permapress', number: 4, completes: false },
  ])
})

test('reconcile reads issues from the public and the private repository', () => {
  const calls: string[][] = []
  const gh = (args: string[]) => {
    calls.push(args)
    const repo = args[args.indexOf('--repo') + 1]
    const n = repo === PRIV ? 7 : 3
    return JSON.stringify([{ number: n, state: 'OPEN', labels: [{ name: 'flag:x' }] }])
  }
  const board = [
    { repo: 'JournoLabs/permapress', number: 3, itemId: 'p3', status: 'Ready', release: null },
    { repo: PRIV, number: 7, itemId: 'q7', status: 'In progress', release: null },
  ]
  const issues = readIssues(['JournoLabs/permapress', PRIV], { gh, board })
  expect(calls.map((c) => c[c.indexOf('--repo') + 1])).toEqual(['JournoLabs/permapress', PRIV])
  expect(issues).toEqual([
    { repo: 'JournoLabs/permapress', number: 3, state: 'OPEN', status: 'Ready', release: null, itemId: 'p3', flags: ['x'] },
    { repo: PRIV, number: 7, state: 'OPEN', status: 'In progress', release: null, itemId: 'q7', flags: ['x'] },
  ])
})

test('plans and reports name a private issue by its repository', () => {
  const issues = [{ repo: PRIV, number: 7, state: 'OPEN', status: 'Ready', release: null, itemId: 'q7', flags: [] }]
  const evidence = new Map([
    [`${PRIV}#7`, { onBranch: true, inReview: false, completedLive: false, allLive: true, release: null }],
    [`${PRIV}#8`, live],
  ])
  const { changes, reports } = planChanges(issues, evidence)
  expect(changes).toEqual([{ repo: PRIV, issue: 7, itemId: 'q7', setStatus: 'In progress' }])
  expect(reports.some((r) => r.includes(`${PRIV}#8 is not an issue in ${PRIV}`))).toBe(true)
})
