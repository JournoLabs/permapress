/**
 * The check names that scripts/promote and the workflows wait on are CI job names (0171). A
 * renamed job otherwise leaves promote's --wait and the staging gate waiting on a check that
 * never runs. Also checks that only scripts/deploy-vercel names the Vercel CLI and project ids,
 * and that promote and release.js find this repository's remote by URL rather than assuming origin
 * (0324, 0339).
 * Run: bun scripts/test-deploy-checks.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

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

// deploy-vercel against a fake npx that stands in for the CLI, so nothing deploys. `pull` writes the
// project's settings, whose Root Directory still names the Reader's old folder; `build` records them
// as deploy-vercel left them; `deploy` records that it was reached.
const fakeDeploy = (app: string, buildExit: number) => {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-vercel-'))
  try {
    mkdirSync(join(dir, 'bin'))
    // With node_modules there, deploy-vercel doesn't run bun install.
    mkdirSync(join(dir, 'tree/node_modules'), { recursive: true })
    const built = join(dir, 'built.json')
    const deployed = join(dir, 'deployed')
    writeFileSync(
      join(dir, 'bin', 'npx'),
      `#!/usr/bin/env bash
shift 2
case "$1" in
  pull) mkdir -p .vercel; printf '%s' '{"projectId":"p","orgId":"o","settings":{"rootDirectory":"apps/site","framework":"astro"}}' > .vercel/project.json ;;
  build) cp .vercel/project.json "${built}"; exit ${buildExit} ;;
  deploy) touch "${deployed}"; echo https://example.com ;;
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
    const project = JSON.parse(readFileSync(built, 'utf8')) as { settings: { rootDirectory?: string; framework?: string } }
    return { code: run.exitCode, err: run.stderr.toString(), settings: project.settings, deployed: existsSync(deployed) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const readerBuild = fakeDeploy('reader', 1)
assert.notEqual(readerBuild.code, 0, 'the fake build fails, so deploy-vercel must stop')
assert.deepEqual(
  readerBuild.settings,
  { rootDirectory: 'apps/reader', framework: 'astro' },
  'the Reader builds from apps/reader whatever the project says, and other settings are kept',
)
// The tree has neither check, so each app must stop on its missing check instead of skipping it.
for (const [app, check] of [['web', 'ensure-chain-schemas.ts'], ['reader', 'check-reader-ssr.mjs']]) {
  const r = fakeDeploy(app, 0)
  assert.notEqual(r.code, 0, `${app}: a missing ${check} stops the deploy`)
  assert.ok(r.err.includes(check), `${app}: stops at ${check}, not before:\n${r.err}`)
  assert.equal(r.deployed, false, `${app}: nothing deploys without ${check}`)
}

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

// CI runs on a fork's pull request, so it may hold nothing a stranger's code shouldn't: no secrets, a
// read-only token, and no workflow that runs such code with the base repository's rights.
const ciWorkflow = Bun.YAML.parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  on: Record<string, { branches?: string[] } | null>
  permissions?: Record<string, string>
  jobs: Record<string, { permissions?: unknown }>
}
assert.deepEqual(ciWorkflow.on.pull_request?.branches, ['staging'], 'CI runs on pull requests to staging')
assert.ok(ciWorkflow.permissions, 'ci.yml sets its token permissions')
for (const [scope, access] of Object.entries(ciWorkflow.permissions)) {
  assert.ok(access === 'read' || access === 'none', `ci.yml has ${scope}: ${access}`)
}
for (const [id, job] of Object.entries(ciWorkflow.jobs)) {
  assert.equal(job.permissions, undefined, `ci.yml's ${id} sets its own permissions`)
}
assert.doesNotMatch(readFileSync('.github/workflows/ci.yml', 'utf8'), /\bsecrets(\.\w|\[)/, 'ci.yml reads a secret')
for (const file of readdirSync('.github/workflows').filter((f) => /\.ya?ml$/.test(f))) {
  const { on } = Bun.YAML.parse(readFileSync(`.github/workflows/${file}`, 'utf8')) as { on: unknown }
  const triggers = typeof on === 'string' ? [on] : Array.isArray(on) ? on : Object.keys(on as object)
  assert.ok(!triggers.includes('pull_request_target'), `${file} runs on pull_request_target`)
}

// promote and release.js read and push the remote whose URL is this repository, whatever the clone
// calls it (0324, 0339). scripts/public-remote runs here in a temp repo; nothing is fetched.
const PUBLIC_REMOTE = resolve('scripts/public-remote')
const pickRemote = (remotes: Record<string, string>): { code: number; out: string; err: string } => {
  const dir = mkdtempSync(join(tmpdir(), 'promote-remote-'))
  try {
    Bun.spawnSync(['git', 'init', '-q'], { cwd: dir })
    for (const [name, url] of Object.entries(remotes)) Bun.spawnSync(['git', 'remote', 'add', name, url], { cwd: dir })
    const r = Bun.spawnSync([PUBLIC_REMOTE, 'JournoLabs/permapress'], { cwd: dir, stdout: 'pipe', stderr: 'pipe' })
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
// Every git call in promote goes to that remote, never to whatever origin is.
assert.match(promote, /^remote=\$\("\$PUBLIC_REMOTE" "\$REPO"\)/m, 'promote finds its remote with scripts/public-remote')
assert.match(promote, /^DEPLOY_SCRIPTS=\(.*scripts\/public-remote\b.*\)/m, 'promote checks that scripts/public-remote is reviewed')
const named = promote.split('\n').filter((l) => !l.trimStart().startsWith('#') && /\borigin\b(?!\})/.test(l.replace(/API_ORIGIN|api-origin/g, '')))
assert.deepEqual(named, [], `scripts/promote names origin:\n${named.join('\n')}`)

// release.js tag, against local repositories: it tags the public one's main under any remote name,
// and a push the clone's hook refuses leaves no tag anywhere.
const releaseDir = mkdtempSync(join(tmpdir(), 'release-tag-'))
try {
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@example.com',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@example.com',
  }
  const publicRepo = join(releaseDir, 'JournoLabs/permapress.git')
  const otherRepo = join(releaseDir, 'someone/other.git')
  const clone = join(releaseDir, 'clone')
  const git = (cwd: string, ...args: string[]): string => {
    const r = Bun.spawnSync(['git', ...args], { cwd, env, stdout: 'pipe', stderr: 'pipe' })
    assert.equal(r.exitCode, 0, `git ${args.join(' ')}: ${r.stderr}`)
    return r.stdout.toString().trim()
  }
  const tag = (): { code: number; err: string } => {
    const r = Bun.spawnSync(['node', resolve('scripts/release.js'), 'tag'], { cwd: clone, env, stdout: 'pipe', stderr: 'pipe' })
    return { code: r.exitCode ?? -1, err: r.stderr.toString() }
  }
  for (const dir of [publicRepo, otherRepo, join(clone, 'apps/desktop')]) mkdirSync(dir, { recursive: true })
  git(publicRepo, 'init', '-q', '--bare')
  git(otherRepo, 'init', '-q', '--bare')
  git(clone, 'init', '-q', '-b', 'main')
  for (const file of ['package.json', 'apps/desktop/package.json']) writeFileSync(join(clone, file), '{"version":"9.8.7"}')
  git(clone, 'add', '.')
  git(clone, 'commit', '-q', '-m', 'release')
  git(clone, 'remote', 'add', 'origin', otherRepo)
  git(clone, 'remote', 'add', 'upstream', publicRepo)
  git(clone, 'push', '-q', 'upstream', 'main')

  const hook = join(clone, '.git/hooks/pre-push')
  mkdirSync(join(clone, '.git/hooks'), { recursive: true })
  writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const refused = tag()
  assert.equal(refused.code, 1)
  assert.match(refused.err, /nothing was tagged/)
  assert.deepEqual([git(clone, 'tag'), git(publicRepo, 'tag')], ['', ''])

  rmSync(hook)
  const tagged = tag()
  assert.equal(tagged.code, 0, tagged.err)
  assert.equal(git(publicRepo, 'rev-parse', 'v9.8.7^{commit}'), git(clone, 'rev-parse', 'main'))
  assert.equal(git(otherRepo, 'tag'), '', 'origin gets no tag')
  assert.match(tag().err, /already released/)
} finally {
  rmSync(releaseDir, { recursive: true, force: true })
}

console.log(`ok:${requiredChecks.length} required checks and ${queried.length} queried check names are CI jobs`)
