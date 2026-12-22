/**
 * scripts/check.mjs runs every step after a failure, names each one that failed, picks up any
 * `test:*` script, and keeps the network guard on in the scripts it batches.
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

function check(scripts) {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { 'type-check': 'true', lint: 'true', ...scripts } }))
  const r = spawnSync('node', [CHECK], { cwd: dir, encoding: 'utf8' })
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
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('test-check: ok')
