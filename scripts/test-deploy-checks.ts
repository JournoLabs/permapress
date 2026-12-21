/**
 * The check names that scripts/promote and the workflows wait on are CI job names (0171). A
 * renamed job otherwise leaves promote's --wait and the staging gate waiting on a check that
 * never runs. Also checks that only scripts/deploy-vercel names the Vercel CLI and project ids,
 * and that promote finds this repository's remote by URL rather than assuming origin (0324).
 * Run: bun scripts/test-deploy-checks.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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

// deploy-vercel builds the Reader from the folder the tree it deploys has, whatever Root Directory
// the Vercel project names: staging and production share the project but may build trees from
// before and after apps/site became apps/reader. A fake npx stands in for the CLI: `pull` writes
// the project's settings, `build` records them as deploy-vercel left them and fails, so nothing
// deploys.
const builtRoot = (app: string, folder: string): string | undefined => {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-vercel-'))
  try {
    mkdirSync(join(dir, 'bin'))
    mkdirSync(join(dir, 'tree', folder), { recursive: true })
    const record = join(dir, 'built.json')
    writeFileSync(
      join(dir, 'bin', 'npx'),
      `#!/usr/bin/env bash
shift 2
case "$1" in
  pull) mkdir -p .vercel; printf '%s' '{"projectId":"p","orgId":"o","settings":{"rootDirectory":"apps/site","framework":"astro"}}' > .vercel/project.json ;;
  build) cp .vercel/project.json "${record}"; exit 1 ;;
  *) exit 1 ;;
esac
`,
      { mode: 0o755 },
    )
    const run = Bun.spawnSync([join(process.cwd(), 'scripts/deploy-vercel'), app, 'staging'], {
      cwd: join(dir, 'tree'),
      env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, VERCEL_TOKEN: 'test' },
      stderr: 'pipe',
      stdout: 'pipe',
    })
    assert.notEqual(run.exitCode, 0, 'the fake build fails, so deploy-vercel must stop')
    if (!existsSync(record)) return undefined
    const project = JSON.parse(readFileSync(record, 'utf8')) as { settings: { rootDirectory?: string; framework?: string } }
    assert.equal(project.settings.framework, 'astro', 'other settings are kept')
    return project.settings.rootDirectory
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
assert.equal(builtRoot('reader', 'apps/reader'), 'apps/reader', 'a tree with apps/reader builds apps/reader')
assert.equal(builtRoot('reader', 'apps/site'), 'apps/site', 'a tree with only apps/site builds apps/site')

// Releases and the main guard run only in a JournoLabs repository, never in a fork. Each job in
// every workflow but FORK_SAFE starts its `if` with a repository check, or needs a job that does
// (and doesn't run regardless of it).
const FORK_SAFE = ['ci.yml']
const REPO_GUARD = /^\s*github\.repository == 'JournoLabs\/[\w.-]+'\s*(&&|$)/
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
assert.ok(!guardedIf("github.repository == 'someone/permapress'"))
assert.ok(!guardedIf("github.repository_owner == 'JournoLabs'"))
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

// promote reads and pushes the remote whose URL is this repository, whatever the clone calls it
// (0324). Its public_remote function runs here against remotes in a temp repo; nothing is fetched.
const promoteFn = promote.match(/^public_remote\(\) \{\n[\s\S]*?\n\}\n/m)?.[0]
assert.ok(promoteFn, 'scripts/promote has no public_remote function')
const pickRemote = (remotes: Record<string, string>): { code: number; out: string; err: string } => {
  const dir = mkdtempSync(join(tmpdir(), 'promote-remote-'))
  try {
    Bun.spawnSync(['git', 'init', '-q'], { cwd: dir })
    for (const [name, url] of Object.entries(remotes)) Bun.spawnSync(['git', 'remote', 'add', name, url], { cwd: dir })
    const r = Bun.spawnSync(
      ['bash', '-c', `set -euo pipefail; say() { printf '%s\\n' "$*"; }\n${promoteFn}\npublic_remote JournoLabs/permapress`],
      { cwd: dir, stdout: 'pipe', stderr: 'pipe' },
    )
    return { code: r.exitCode ?? -1, out: r.stdout.toString().trim(), err: r.stderr.toString() }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
assert.deepEqual(pickRemote({ origin: 'git@github.com:JournoLabs/permapress.git' }).out, 'origin')
for (const url of [
  'https://github.com/JournoLabs/permapress',
  'https://github.com/journolabs/PermaPress.git/',
  'ssh://git@github.com/JournoLabs/permapress.git',
]) {
  const r = pickRemote({ origin: 'git@github.com:someone/fork.git', upstream: url })
  assert.deepEqual([url, r.code, r.out], [url, 0, 'upstream'])
}
for (const remotes of [
  { origin: 'git@github.com:JournoLabs/permapress-api.git' },
  { origin: 'git@github.com:JournoLabs/permapress-extras.git' },
  { origin: 'git@github.com:someone/JournoLabs/permapress-x.git' },
  {},
]) {
  const r = pickRemote(remotes)
  assert.deepEqual([remotes, r.code], [remotes, 1])
  assert.match(r.err, /No remote of this clone is JournoLabs\/permapress/)
}
const two = pickRemote({ a: 'git@github.com:JournoLabs/permapress.git', b: 'https://github.com/JournoLabs/permapress' })
assert.equal(two.code, 1)
assert.match(two.err, /Two remotes/)
// Every git call goes to that remote, never to whatever origin is.
const named = promote.split('\n').filter((l) => !l.trimStart().startsWith('#') && /\borigin\b(?!\})/.test(l.replace(/API_ORIGIN|api-origin/g, '')))
assert.deepEqual(named, [], `scripts/promote names origin:\n${named.join('\n')}`)

console.log(`ok: ${requiredChecks.length} required checks and ${queried.length} queried check names are CI jobs`)
