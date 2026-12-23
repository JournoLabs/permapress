/**
 * scripts/check.mjs runs every step after a failure, names each one that failed, picks up any
 * `test:*` script, and keeps the network guard on in the scripts it batches. With --tests it leaves
 * out type-check and lint.
 * Run: node scripts/test-check.mjs  (from repo root)
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const CHECK = resolve('scripts/check.mjs')
const GUARDED = 'bun test --preload ./scripts/test-network-guard.mjs'
const dir = mkdtempSync(join(tmpdir(), 'pp-check-'))

// CI's log format, which bun test prints only without the variables an agent's shell sets.
const { PATH, HOME, TMPDIR } = process.env
const ACTIONS = { PATH, HOME, ...(TMPDIR && { TMPDIR }), CI: 'true', GITHUB_ACTIONS: 'true' }

function check(scripts, args = [], env = process.env) {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { 'type-check': 'true', lint: 'true', ...scripts } }))
  const r = spawnSync('node', [CHECK, ...args], { cwd: dir, encoding: 'utf8', env })
  return { ...r, last: (r.status === 0 ? r.stdout : r.stderr).trim().split('\n').pop() }
}
const testFile = (name, body) => writeFileSync(join(dir, `${name}.test.ts`), `import { expect, test } from 'bun:test'\ntest('${name}', async () => { ${body} })\n`)

try {
  mkdirSync(join(dir, 'scripts'))
  for (const f of ['test-network-guard.mjs', 'test-network-allowlist.json']) copyFileSync(join('scripts', f), join(dir, 'scripts', f))
  testFile('good', 'expect(1).toBe(1)')
  testFile('also', 'expect(1).toBe(1)')
  testFile('bad', 'expect(1).toBe(2)')
  // Catches the block, as code under test may. .invalid never resolves, should the guard be off.
  testFile('net', "await fetch('http://guard-probe.invalid/').catch(() => {})")
  const good = { 'test:good': `${GUARDED} good.test.ts`, 'test:also': `${GUARDED} also.test.ts`, 'test:own': 'echo own ran' }

  const pass = check({ ...good, build: 'exit 1' })
  assert.equal(pass.status, 0, pass.stdout + pass.stderr)
  assert.equal(pass.last, 'check: all 5 passed')

  const fail = check({
    ...good,
    lint: 'echo lint says why; exit 1',
    'test:bad': `${GUARDED} bad.test.ts good.test.ts`,
    'test:net': `${GUARDED} net.test.ts`,
    'test:gone': `${GUARDED} gone.test.ts`,
    'test:other': 'exit 3',
    'test:last': 'touch last-ran',
  })
  assert.equal(fail.status, 1)
  const [, count, names] = fail.last.match(/^check: (\d+) of 10 failed: (.*)$/) ?? assert.fail(fail.last)
  assert.deepEqual(names.split(', ').sort(), ['lint', 'test:bad', 'test:gone', 'test:net', 'test:other'])
  assert.equal(count, '5')
  assert.match(fail.stdout, /── lint failed .*\n(.*\n)*lint says why/)
  assert.match(fail.stdout, /ok {4}test:last/)

  const tests = check({ ...good, lint: 'exit 1', 'type-check': 'exit 1' }, ['--tests'])
  assert.equal(tests.status, 0, tests.stdout + tests.stderr)
  assert.equal(tests.last, 'check: all 3 passed')

  const ci = check({ ...good, 'test:bad': `${GUARDED} bad.test.ts`, 'test:net': `${GUARDED} net.test.ts` }, ['--tests'], ACTIONS)
  assert.equal(ci.status, 1)
  const [, ciNames] = ci.last.match(/^check: 2 of 5 failed: (.*)$/) ?? assert.fail(ci.last)
  assert.deepEqual(ciNames.split(', ').sort(), ['test:bad', 'test:net'])
  assert.match(ci.stdout, /^::error::Failed: test:/m)

  // Past 20 tests bun repeats the failures after the last file, here the slow one.
  writeFileSync(join(dir, 'slow.test.ts'), `import { test } from 'bun:test'\nfor (let i = 0; i < 25; i++) test('t' + i, () => {})\ntest('slow', () => Bun.sleep(500))\n`)
  const recap = check({ 'test:bad': `${GUARDED} bad.test.ts`, 'test:slow': `${GUARDED} slow.test.ts` }, ['--tests'], ACTIONS)
  assert.match(recap.stdout, /^1 tests failed:$/m)
  assert.equal(recap.last, 'check: 1 of 2 failed: test:bad')

  const typo = check(good, ['--test'])
  assert.equal(typo.status, 2)
  assert.equal(typo.last, 'usage: check.mjs [--tests]')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('test-check: ok')
