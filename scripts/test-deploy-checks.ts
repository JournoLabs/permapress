/**
 * The check names that scripts/promote and the workflows wait on are CI job names (0171). A
 * renamed job otherwise leaves promote's --wait and the staging gate waiting on a check that
 * never runs. Also checks that only scripts/deploy-vercel names the Vercel CLI and project ids.
 * Run: bun scripts/test-deploy-checks.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const ci = Bun.YAML.parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  jobs: Record<string, { name?: string }>
}
const jobNames = new Set(Object.entries(ci.jobs).map(([id, job]) => job.name ?? id))

// promote's REQUIRED_CHECKS=("…" "…")
const promote = readFileSync('scripts/promote', 'utf8')
const required = promote.match(/^REQUIRED_CHECKS=\((.*)\)/m)
assert.ok(required, 'scripts/promote has no REQUIRED_CHECKS line')
const requiredChecks = [...required[1].matchAll(/"([^"]*)"/g)].map((m) => m[1])
assert.ok(requiredChecks.length > 0, 'REQUIRED_CHECKS is empty')

// Every check-runs?check_name=… query in a workflow.
const queried: string[] = []
for (const file of readdirSync('.github/workflows')) {
  if (!/\.ya?ml$/.test(file)) continue
  const text = readFileSync(`.github/workflows/${file}`, 'utf8')
  for (const m of text.matchAll(/check-runs\?check_name=([^"'&\s]+)/g)) {
    queried.push(`${file}: ${decodeURIComponent(m[1])}`)
  }
}
assert.ok(queried.some((q) => q.startsWith('deploy-staging.yml: ')), 'deploy-staging.yml queries no check name')

const unknown = [
  ...requiredChecks.filter((name) => !jobNames.has(name)).map((name) => `scripts/promote: ${name}`),
  ...queried.filter((q) => !jobNames.has(q.slice(q.indexOf(': ') + 2))),
]
assert.deepEqual(unknown, [], `check names that aren't CI job names (${[...jobNames].join(', ')}):\n${unknown.join('\n')}`)

// scripts/deploy-vercel is the one place that names the Vercel CLI version and project ids.
const copies: string[] = []
for (const file of ['scripts/promote', ...readdirSync('.github/workflows').map((f) => `.github/workflows/${f}`)]) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/vercel@\d[\w.-]*|prj_\w+|team_\w+/g)) copies.push(`${file}: ${m[0]}`)
}
assert.deepEqual(copies, [], `Vercel values outside scripts/deploy-vercel:\n${copies.join('\n')}`)

// Deploys, releases and the main guard run in the public repository only, never in a fork. Each
// job in every workflow but FORK_SAFE starts its `if` with the repository check, or needs a job that
// does (and doesn't run regardless of it).
const FORK_SAFE = ['ci.yml']
const REPO_GUARD = /^\s*github\.repository == 'JournoLabs\/permapress'\s*(&&|$)/
// `&&` binds tighter than `||`, so `guard && x || y` runs whenever y holds: a guarded condition has
// no `||` outside parentheses.
const guardedIf = (cond: string): boolean => {
  const bare = cond.replace(/^\$\{\{\s*|\s*\}\}$/g, '')
  if (!REPO_GUARD.test(bare)) return false
  let top = bare.replace(/'[^']*'/g, "''")
  for (let prev = ''; prev !== top; ) [prev, top] = [top, top.replace(/\([^()]*\)/g, '')]
  return !top.includes('||')
}
const GUARD = "github.repository == 'JournoLabs/permapress'"
assert.ok(guardedIf(GUARD))
assert.ok(guardedIf(`\${{ ${GUARD} && github.event_name == 'push' }}`))
assert.ok(guardedIf(`${GUARD} && (github.event_name == 'push' || inputs.force)`))
assert.ok(!guardedIf(`${GUARD} && github.event_name == 'push' || inputs.force`), 'guard && x || y runs when y holds')
assert.ok(!guardedIf(`github.event_name == 'push' || ${GUARD}`))
assert.ok(!guardedIf("github.repository == 'JournoLabs/permapress-api'"))
const unguarded: string[] = []
for (const file of readdirSync('.github/workflows').filter((f) => /\.ya?ml$/.test(f) && !FORK_SAFE.includes(f))) {
  const wf = Bun.YAML.parse(readFileSync(`.github/workflows/${file}`, 'utf8')) as {
    jobs: Record<string, { if?: string; needs?: string | string[] }>
  }
  const guarded = (id: string, seen: Set<string> = new Set()): boolean => {
    const job = wf.jobs[id]
    if (!job || seen.has(id)) return false
    seen.add(id)
    if (typeof job.if === 'string' && guardedIf(job.if)) return true
    // always(), failure() and cancelled() run a job even when the job it needs was skipped.
    if (typeof job.if === 'string' && /\b(always|failure|cancelled)\(\)/.test(job.if)) return false
    const needs = job.needs === undefined ? [] : Array.isArray(job.needs) ? job.needs : [job.needs]
    return needs.some((n) => guarded(n, seen))
  }
  for (const id of Object.keys(wf.jobs)) if (!guarded(id)) unguarded.push(`${file}: ${id}`)
}
assert.deepEqual(unguarded, [], `jobs that would run in a fork:\n${unguarded.join('\n')}`)

console.log(`ok: ${requiredChecks.length} required checks and ${queried.length} queried check names are CI jobs`)
