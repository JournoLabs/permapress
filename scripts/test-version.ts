/**
 * scripts/version: a commit's version is its ancestor count plus the offset in that commit's own
 * `.version-offset`, or the bare count when it has none (0260, 0312). Also checks that everything
 * that stamps or reads a version calls it.
 * Run: bun scripts/test-version.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const VERSION = resolve('scripts/version')

const repo = mkdtempSync(join(tmpdir(), 'version-'))
const git = (...args: string[]) => {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}
const commit = (file: string, text: string) => {
  writeFileSync(join(repo, file), text)
  git('add', '-A')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', file)
  return git('rev-parse', 'HEAD')
}
const version = (ref: string) => spawnSync(VERSION, [ref], { cwd: repo, encoding: 'utf8' })

try {
  git('init', '-q')
  const first = commit('a', '1')
  const second = commit('b', '2')
  assert.equal(version(second).stdout, '2\n', 'no .version-offset: the ancestor count')

  const third = commit('.version-offset', '1432\n')
  const fourth = commit('c', '4')
  assert.equal(version(third).stdout, '1435\n', 'the commit that adds the offset counts it')
  assert.equal(version(fourth).stdout, '1436\n', 'a later commit keeps the offset')
  assert.equal(version(first).stdout, '1\n', "an earlier commit reads its own tree, which has none")
  assert.equal(version('HEAD').stdout, '1436\n', 'a ref works as well as a sha')

  commit('.version-offset', 'twelve\n')
  const bad = version('HEAD')
  assert.notEqual(bad.status, 0, 'an offset that is not a whole number fails')
  assert.match(bad.stderr, /\.version-offset/)

  assert.notEqual(version('no-such-ref').status, 0, 'an unknown commit fails')
} finally {
  rmSync(repo, { recursive: true, force: true })
}

// Every place that stamps or reads a version goes through scripts/version, not a bare count.
// A workflow that stamps VITE_BUILD_VERSION counts too.
const stampers = readdirSync('.github/workflows')
  .map((f) => `.github/workflows/${f}`)
  .filter((f) => readFileSync(f, 'utf8').includes('VITE_BUILD_VERSION'))
for (const file of ['scripts/promote', 'scripts/reconcile-issues.mjs', ...stampers]) {
  const text = readFileSync(file, 'utf8')
  // promote finds it beside itself, as it does deploy-vercel.
  assert.match(text, /(scripts|pwd\))\/version\b/, `${file} calls scripts/version`)
  assert.doesNotMatch(text, /rev-list'?,? '?--count/, `${file} counts ancestors itself`)
}

console.log('ok: scripts/version adds the commit’s own offset, and promote, reconcile and any workflow that stamps it use it')
