/**
 * Every `test:*` script loads scripts/test-network-guard.mjs, and the guard blocks an outside host
 * under each runner while letting loopback through.
 * Run: node scripts/test-network-guard-check.mjs  (from repo root)
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const GUARD = './scripts/test-network-guard.mjs'
const FLAG = { tsx: '--import', node: '--import', bun: '--preload' }

// Each tsx, node, bun or bun test command in a test script names the guard.
const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'))
const missing = []
for (const [name, script] of Object.entries(scripts)) {
  if (!name.startsWith('test:')) continue
  for (const command of script.split(/&&|;|\|\|/)) {
    const words = command.replace(/[()]/g, ' ').trim().split(/\s+/)
    const runner = words[0]
    if (!(runner in FLAG) || words[1] === 'install' || words[0] === 'cd') continue
    const at = runner === 'bun' && words[1] === 'test' ? 2 : 1
    if (words[at] !== FLAG[runner] || words[at + 1] !== GUARD) missing.push(`${name}: ${command.trim()}`)
  }
}
assert.deepEqual(missing, [], `test scripts that run without ${GUARD}:\n${missing.join('\n')}`)

// The guard blocks fetch and raw TCP to an outside host, lets loopback through to a real
// connection error, and fails the process even when the blocks are caught. Nothing leaves the
// machine: a blocked call never resolves the name.
const probe = `
  const results = {}
  const record = (key, err) => { results[key] = /Blocked network request/.test(String(err?.message)) ? 'blocked' : 'passed' }
  await fetch('https://example.com/').then(() => record('outside'), (e) => record('outside', e))
  await fetch('http://127.0.0.1:9/').then(() => record('loopback'), (e) => record('loopback', e))
  try { (await import('node:net')).connect(80, 'example.com').destroy(); record('tcp') } catch (e) { record('tcp', e) }
  console.log(JSON.stringify(results))
`
const runners = [
  ['node', ['--import', GUARD, '--input-type=module', '-e', probe]],
  ['bun', ['--preload', GUARD, '-e', probe]],
]
for (const [runner, args] of runners) {
  const out = spawnSync(runner, args, { encoding: 'utf8' })
  // The probe caught every block, and still exits non-zero.
  assert.equal(out.status, 1, `${runner}: ${out.stderr}`)
  assert.match(out.stderr, /Test tried to reach the network: https:\/\/example\.com, example\.com:80/, runner)
  assert.deepEqual(
    JSON.parse(out.stdout.trim().split('\n').pop()),
    { outside: 'blocked', loopback: 'passed', tcp: 'blocked' },
    runner,
  )
}

console.log('test-network-guard-check: ok')
