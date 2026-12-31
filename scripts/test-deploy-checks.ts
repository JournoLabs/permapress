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
// Only the image's job may fail and leave a deploy to go ahead (0360).
const ignored = promote.match(/^IGNORED_CHECKS=\((.*)\)/m)
assert.equal(ignored?.[1], '"Reader image"', "promote's IGNORED_CHECKS")
assert.ok(requiredChecks.length > 0, 'REQUIRED_CHECKS is empty')

// Every check-runs?check_name=… query in a workflow, and every name one asks scripts/what-changed
// about.
const queried: string[] = []
for (const file of readdirSync('.github/workflows')) {
  if (!/\.ya?ml$/.test(file)) continue
  const text = readFileSync(`.github/workflows/${file}`, 'utf8')
  for (const m of text.matchAll(/check-runs\?check_name=([^"'&\s]+)/g)) {
    queried.push(`${file}: ${decodeURIComponent(m[1])}`)
  }
  for (const m of text.matchAll(/scripts\/what-changed "([^"]*)"/g)) queried.push(`${file}: ${m[1]}`)
}

const unknown = [
  ...requiredChecks.filter((name) => !jobNames.has(name)).map((name) => `scripts/promote: ${name}`),
  ...['Reader image'].filter((name) => !jobNames.has(name)).map((name) => `scripts/promote ignores: ${name}`),
  ...queried.filter((q) => !jobNames.has(q.slice(q.indexOf(': ') + 2))),
]
assert.deepEqual(unknown, [], `check names that aren't CI job names (${[...jobNames].join(', ')}):\n${unknown.join('\n')}`)

// promote's own ci_status, cut out of the script and run against a fake gh. Nothing else of promote runs.
const ciStatus = promote.match(/^ci_status\(\) \{\n[\s\S]*?^\}$/m)?.[0]
assert.ok(ciStatus, 'scripts/promote has no ci_status')
type Run = [name: string, state: string]
const gate = (runs: Run[]): { code: number; why: string; ignored: string; count: string } => {
  const dir = mkdtempSync(join(tmpdir(), 'promote-checks-'))
  try {
    // A state GitHub gives a run that hasn't completed is its status; any other is its conclusion.
    const check_runs = runs.map(([name, state], id) =>
      ['queued', 'in_progress'].includes(state)
        ? { id, name, status: state, conclusion: null }
        : { id, name, status: 'completed', conclusion: state },
    )
    writeFileSync(join(dir, 'runs.json'), JSON.stringify({ check_runs }))
    writeFileSync(
      join(dir, 'gh'),
      `#!/usr/bin/env bash
case "$*" in
  *check-runs*) cat "${dir}/runs.json" ;;
  *statuses*) echo success ;;
  *deployments*) echo 1 ;;
  *) exit 1 ;;
esac
`,
      { mode: 0o755 },
    )
    const script = `set -euo pipefail
REPO=o/r sha=abc short=abc why="" run_count=""
${required[0]}
${ignored?.[0]}
${ciStatus}
code=0; ci_status || code=$?
printf '%s\\0' "$code" "$why" "$ignored" "$run_count"`
    const r = Bun.spawnSync(['bash', '-c', script], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
      stdout: 'pipe',
      stderr: 'pipe',
    })
    assert.equal(r.exitCode, 0, r.stderr.toString())
    const [code, why, ignoredLines, count] = r.stdout.toString().split('\0')
    return { code: Number(code), why, ignored: ignoredLines, count }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const passed: Run[] = requiredChecks.map((name) => [name, 'success'])
assert.deepEqual(gate([...passed, ['Reader image', 'success']]), { code: 0, why: '', ignored: '', count: String(passed.length) })
for (const state of ['failure', 'cancelled', 'timed_out', 'in_progress', 'queued']) {
  const r = gate([...passed, ['Reader image', state]])
  assert.equal(r.code, 0, `Reader image ${state} holds up a deploy: ${r.why}`)
  assert.match(r.ignored, new RegExp(`^⚠️ Reader image: ${state}\\. .*\\n$`), `promote doesn't say Reader image is ${state}`)
}
assert.equal(gate([...passed, ['Reader image', 'failure'], ['Reader image', 'success']]).ignored, '', 'the newest run counts')
// Every other job still counts, whether or not it is a required one.
for (const [name, code] of [['Lint', 1], ['Staging contains main', 2], ['Reader image 2', 2]] as const) {
  const r = gate([...passed, ['Reader image', 'failure'], [name, 'failure']])
  assert.equal(r.code, code, `${name} failed`)
  assert.match(r.why, new RegExp(`${name}: failure`))
  assert.doesNotMatch(r.why, /Reader image: /)
}
assert.equal(gate([...passed, ['Staging contains main', 'in_progress']]).code, 2)
assert.equal(gate(passed.slice(1)).code, 2, 'a required job that never ran')
assert.match(gate([['Reader image', 'success']]).why, /No check runs/, 'the ignored job alone is no CI')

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
    const project = JSON.parse(readFileSync(built, 'utf8')) as { settings: { rootDirectory?: string; framework?: string; installCommand?: string } }
    return { code: run.exitCode, err: run.stderr.toString(), settings: project.settings, deployed: existsSync(deployed) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const readerBuild = fakeDeploy('reader', 1)
assert.notEqual(readerBuild.code, 0, 'the fake build fails, so deploy-vercel must stop')
assert.deepEqual(
  readerBuild.settings,
  {
    rootDirectory: 'apps/reader',
    framework: 'astro',
    installCommand: `bun install --os=${process.platform} --cpu=${process.arch} --os=linux --cpu=x64`,
  },
  "the Reader builds from apps/reader whatever the project says, with Linux's binaries, and other settings are kept",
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

// A job that skips on a docs-only push asks about itself, so a failure isn't passed over by the next
// docs push.
const steps = Bun.YAML.parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  jobs: Record<string, { name: string; steps: { id?: string; run?: string }[] }>
}
for (const id of ['verify', 'reader-image']) {
  const job = steps.jobs[id]
  assert.equal(job.steps.find((s) => s.id === 'changes')?.run, `scripts/what-changed "${job.name}"`, `${id}'s What changed`)
}
assert.ok(!requiredChecks.includes(steps.jobs['reader-image'].name), "the image's job isn't one promote requires")

// The image's job pulls what its checks run, before anything with a time limit does.
const pulls = steps.jobs['reader-image'].steps.find((s) => s.run?.includes('docker pull'))?.run ?? ''
const usedImages = new Set([
  ...readFileSync('deploy/self-host/compose.yml', 'utf8').matchAll(/^\s*image: ([a-z][\w./-]*:[\w.-]+)$/gm),
  ...readFileSync('deploy/self-host/Dockerfile', 'utf8').matchAll(/^FROM (node:\S+)$/gm),
  ...readFileSync('scripts/check-page-cache.mjs', 'utf8').matchAll(/^const (?:NGINX|NODE) = '([^']+)'$/gm),
].map((m) => m[1]))
assert.equal(usedImages.size, 3, `the images of compose.yml, the Dockerfile and check-page-cache.mjs: ${[...usedImages].join(', ')}`)
for (const used of usedImages) assert.ok(pulls.includes(used), `ci.yml doesn't pull ${used}`)

// The Reader's release. What it publishes can't be taken back, so one job can write, it runs only
// where the variable is on, and nothing is sent from the others.
type ReleaseJob = {
  if?: string
  needs?: string | string[]
  permissions?: Record<string, string>
  'runs-on': string
  strategy?: { matrix: { include: { arch: string; os: string }[] } }
  steps: { run?: string; uses?: string; with?: Record<string, string> }[]
}
const imageText = readFileSync('.github/workflows/reader-image.yml', 'utf8')
const imageRelease = Bun.YAML.parse(imageText) as {
  on: unknown
  permissions: Record<string, string>
  concurrency: { 'cancel-in-progress': boolean }
  env: Record<string, string>
  jobs: Record<string, ReleaseJob>
}
const needsOf = (id: string): string[] => [imageRelease.jobs[id].needs ?? []].flat()
assert.deepEqual(Object.keys(imageRelease.jobs), ['on-main', 'check', 'publish', 'verify'])
assert.deepEqual(imageRelease.on, { push: { tags: ['v*'] } }, 'the image is released by a tag and nothing else')
assert.equal(imageRelease.concurrency['cancel-in-progress'], false, 'a publish is never cut short')
assert.equal(imageRelease.jobs['on-main'].if, GUARD)
assert.ok(imageRelease.jobs['on-main'].steps.some((s) => s.run?.includes('git merge-base --is-ancestor "$GITHUB_SHA" origin/main')))
for (const id of ['check', 'publish', 'verify']) assert.ok(needsOf(id).includes('on-main'), `${id} needs on-main`)
assert.ok(needsOf('publish').includes('check'), 'publish needs check')
assert.ok(needsOf('verify').includes('publish'), 'verify needs publish')
assert.equal(imageRelease.jobs.publish.if, "vars.READER_IMAGE_PUBLISH == 'on'")
for (const id of ['check', 'verify']) assert.equal(imageRelease.jobs[id].if, undefined, `${id} runs when what it needs passed`)
assert.deepEqual(imageRelease.permissions, { contents: 'read' })
assert.deepEqual(imageRelease.jobs.publish.permissions, { contents: 'write', packages: 'write' })
for (const [id, job] of Object.entries(imageRelease.jobs)) {
  if (id === 'publish') continue
  for (const [scope, access] of Object.entries(job.permissions ?? {})) assert.equal(access, 'read', `${id} has ${scope}: ${access}`)
  for (const { run = '' } of job.steps) {
    assert.doesNotMatch(run, /docker push|--push|imagetools|skopeo|release (create|upload|edit)|reader-release\.mjs (push|attach)/, `${id} publishes`)
  }
}
assert.doesNotMatch(imageText, /\bsecrets\b/, 'reader-image.yml reads a secret')
// A tag's name is whatever someone typed, and an expression in a script would run it.
for (const { run = '' } of Object.values(imageRelease.jobs).flatMap((job) => job.steps)) assert.doesNotMatch(run, /\$\{\{/)
const { env: ciEnv } = Bun.YAML.parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as { env: Record<string, string> }
for (const pin of ['BUN_VERSION', 'NODE_VERSION']) assert.equal(imageRelease.env[pin], ciEnv[pin], `reader-image.yml's ${pin}`)
const releasePulls = imageRelease.jobs.check.steps.find((s) => s.run?.includes('docker pull'))?.run ?? ''
for (const used of usedImages) assert.ok(releasePulls.includes(used), `reader-image.yml doesn't pull ${used}`)

// What `publish` sends is what `check` saved once its checks had passed, never a build of its own.
const stepWith = (id: string, text: string): number => {
  const at = imageRelease.jobs[id].steps.findIndex((s) => s.run?.includes(text))
  assert.ok(at >= 0, `${id} has no step with ${text}`)
  return at
}
const inOrder = [
  stepWith('check', 'docker build '),
  stepWith('check', 'scripts/check-reader-image-all "$IMAGE:$VERSION" "${from[@]}"'),
  stepWith('check', 'reader-release.mjs save "$IMAGE:$VERSION" release/image'),
  imageRelease.jobs.check.steps.findIndex((s) => s.uses?.startsWith('actions/upload-artifact@')),
]
assert.deepEqual(inOrder, [...inOrder].sort((a, b) => a - b), 'check builds, checks, saves, then uploads')
assert.equal(imageRelease.jobs.check.steps[inOrder[3]].with?.path, 'release')
assert.equal(imageRelease.jobs.check.steps[inOrder[3]].with?.name, 'reader-${{ matrix.arch }}')
const download = imageRelease.jobs.publish.steps.find((s) => s.uses?.startsWith('actions/download-artifact@'))
assert.deepEqual(download?.with, { pattern: 'reader-*', path: 'checked' })
stepWith('publish', 'reader-release.mjs push "$IMAGE:$VERSION" checked/reader-amd64/image checked/reader-arm64/image')
for (const { run = '' } of imageRelease.jobs.publish.steps) {
  assert.doesNotMatch(run, /docker (image |buildx )?build\b|bun |reader-release\.mjs save/, 'publish builds something')
}
for (const id of ['check', 'verify']) {
  const job = imageRelease.jobs[id]
  assert.equal(job['runs-on'], '${{ matrix.os }}')
  assert.deepEqual(
    job.strategy?.matrix.include,
    [{ arch: 'amd64', os: 'ubuntu-latest' }, { arch: 'arm64', os: 'ubuntu-24.04-arm' }],
    `${id} runs each architecture on its own machine`,
  )
}
assert.doesNotMatch(imageText, /qemu|binfmt|--platform/i, 'reader-image.yml emulates an architecture')
// CI runs the same checks, from the same script.
assert.ok(
  steps.jobs['reader-image'].steps.some((s) => s.run === 'scripts/check-reader-image-all "$IMAGE"'),
  "ci.yml's reader-image runs scripts/check-reader-image-all",
)

// scripts/what-changed against a local repository and a fake gh, which records what it was asked
// and answers that `passed` runs of the previous commit succeeded.
const changesDir = mkdtempSync(join(tmpdir(), 'what-changed-'))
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
  const repo = join(changesDir, 'repo')
  const git = (...args: string[]): string => {
    const r = Bun.spawnSync(['git', ...args], { cwd: repo, env, stdout: 'pipe', stderr: 'pipe' })
    assert.equal(r.exitCode, 0, `git ${args.join(' ')}: ${r.stderr}`)
    return r.stdout.toString().trim()
  }
  const commit = (path: string): string => {
    mkdirSync(resolve(repo, path, '..'), { recursive: true })
    writeFileSync(join(repo, path), path)
    git('add', '.')
    git('commit', '-q', '-m', path)
    return git('rev-parse', 'HEAD')
  }
  mkdirSync(repo)
  mkdirSync(join(changesDir, 'bin'))
  git('init', '-q')
  git('remote', 'add', 'origin', repo)
  const asked = join(changesDir, 'asked')
  writeFileSync(join(changesDir, 'bin/gh'), `#!/usr/bin/env bash\necho "$2" > "${asked}"\n[ "$PASSED" != fail ] || exit 1\necho "$PASSED"\n`, { mode: 0o755 })
  const decide = (before: string, { event = 'push', passed = 1 as number | 'fail' } = {}): string => {
    const out = join(changesDir, 'output')
    rmSync(out, { force: true })
    const r = Bun.spawnSync([resolve('scripts/what-changed'), 'Install, test, build'], {
      cwd: repo,
      env: {
        ...env,
        PATH: `${join(changesDir, 'bin')}:${process.env.PATH}`,
        PASSED: String(passed),
        BEFORE: before,
        GITHUB_EVENT_NAME: event,
        GITHUB_REPOSITORY: 'o/r',
        GITHUB_OUTPUT: out,
        GITHUB_STEP_SUMMARY: join(changesDir, 'summary'),
      },
      stderr: 'pipe',
    })
    if (passed === 'fail') {
      assert.notEqual(r.exitCode, 0, 'what-changed went on without an answer from GitHub')
      return existsSync(out) ? readFileSync(out, 'utf8').trim() : ''
    }
    assert.equal(r.exitCode, 0, r.stderr.toString())
    return readFileSync(out, 'utf8').trim()
  }
  const start = commit('src/a.ts')
  commit('docs/a.txt')
  commit('prototype/a.html')
  const docs = commit('apps/reader/README.md')
  assert.equal(decide(start), 'code=false', 'docs-only on top of a passing commit')
  assert.equal(readFileSync(asked, 'utf8').trim(), `repos/o/r/commits/${start}/check-runs?check_name=Install,%20test,%20build`)
  assert.equal(decide(start, { passed: 0 }), 'code=true', 'the previous commit did not pass')
  assert.equal(decide(start, { passed: 'fail' }), '', 'GitHub does not answer')
  assert.equal(decide(start, { event: 'pull_request' }), 'code=true')
  assert.equal(decide(''), 'code=true')
  assert.equal(decide('0'.repeat(40)), 'code=true', 'a new branch')
  assert.equal(decide('1'.repeat(40)), 'code=true', 'a previous head that cannot be fetched')
  commit('src/b.md.ts')
  assert.equal(decide(docs), 'code=true', 'code changed')
} finally {
  rmSync(changesDir, { recursive: true, force: true })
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
