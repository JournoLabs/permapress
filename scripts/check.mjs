/**
 * The pre-landing check: type-check, lint and every `test:*` script in package.json. A new `test:*`
 * script is picked up without editing this file. CI's Tests step runs it with --tests, which leaves
 * out type-check and lint, since they have jobs of their own. The builds and the Reader SSR check
 * run only in CI.
 *
 * Steps run side by side in SLOTS slots. The scripts that are one `bun test` with the network guard
 * run as a single `bun test --parallel`, which takes BATCH_SLOTS of them; every other script is a
 * step of its own. A step's output is printed only if it fails, in one piece.
 *
 * Every step runs even after one fails; the exit code is 1 if any did, and the failures are
 * listed at the end.
 *
 *   bun run check
 *   node scripts/check.mjs --tests
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const SLOTS = 4
const BATCH_SLOTS = 2
const BATCH = /^bun test --preload \.\/scripts\/test-network-guard\.mjs((?: \S+\.test\.tsx?)+)$/

// Bun 1.3.14's --parallel gives each file a fresh global scope without running the preload in it, so
// the network guard is off and nothing says so. 1.4.5 runs it for every file.
const BATCH_MIN_BUN = [1, 4, 5]

const args = process.argv.slice(2)
if (args.some((a) => a !== '--tests')) {
  console.error('usage: check.mjs [--tests]')
  process.exit(2)
}
const testsOnly = args.includes('--tests')

// The package.json of the folder it runs in: `bun run` starts it at the repo root.
const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'))

function canBatch() {
  const version = spawnSync('bun', ['--version'], { encoding: 'utf8' }).stdout?.trim().split(/[.-]/).map(Number) ?? []
  for (const [i, min] of BATCH_MIN_BUN.entries()) {
    if (version[i] !== min) return version[i] > min
  }
  return true
}

const script = (name) => ({ name, slots: 1, args: ['run', name] })
const single = (testsOnly ? [] : ['type-check', 'lint']).map(script)
const batched = new Map() // test file -> the scripts that name it
let batchedScripts = 0
const batching = canBatch()
for (const [name, command] of Object.entries(scripts)) {
  if (!name.startsWith('test:')) continue
  const files = batching ? command.match(BATCH)?.[1].trim().split(' ') : undefined
  // bun test skips a missing file when it is given others, so a script naming one runs alone,
  // where that is an error.
  if (!files?.every((f) => existsSync(f))) {
    single.push(script(name))
    continue
  }
  batchedScripts++
  for (const f of files) batched.set(f, [...(batched.get(f) ?? []), name])
}
const batch = {
  name: 'bun test',
  slots: BATCH_SLOTS,
  args: ['test', `--parallel=${BATCH_SLOTS}`, '--preload', './scripts/test-network-guard.mjs', ...[...batched.keys()].map((f) => `./${f}`)],
  failures: batchFailures,
  // bun test leaves out a file it can't match and still exits 0.
  incomplete: (output) => !output.includes(` across ${batched.size} file`),
}
const steps = batched.size > 0 ? [...single.slice(0, 1), batch, ...single.slice(1)] : single

/** The scripts whose files have a failed test in the batch's output, or the batch itself. */
function batchFailures(output) {
  const names = new Set()
  let file = ''
  // In GitHub Actions bun starts each file's name with ::group::.
  // eslint-disable-next-line no-control-regex
  for (const line of output.replace(/\x1b\[[0-9;]*m/g, '').split('\n')) {
    // Every failure again, after the last file.
    if (/^\d+ tests failed:$/.test(line)) break
    file = line.match(/^(?:::group::)?(?:\.\/)?(\S+\.test\.tsx?):$/)?.[1] ?? file
    if (line.startsWith('(fail)')) for (const name of batched.get(file) ?? []) names.add(name)
  }
  return names.size > 0 ? [...names] : [batch.name]
}

const running = new Set()
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
  process.on(signal, () => {
    for (const child of running) child.kill(signal)
    process.exit(code)
  })
}

function run(step) {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn('bun', step.args, { stdio: ['ignore', 'pipe', 'pipe'] })
    running.add(child)
    const chunks = []
    child.stdout.on('data', (c) => chunks.push(c))
    child.stderr.on('data', (c) => chunks.push(c))
    child.on('error', (err) => chunks.push(Buffer.from(`${err}\n`)))
    child.on('close', (status) => {
      running.delete(child)
      let output = Buffer.concat(chunks).toString()
      const seconds = ((Date.now() - started) / 1000).toFixed(1)
      if (status === 0 && step.incomplete?.(output)) {
        status = 1
        output += `\ncheck: bun test didn't run all ${batched.size} files\n`
      }
      if (status === 0) console.log(`ok    ${step.name} (${seconds}s)`)
      else console.log(`\n── ${step.name} failed (${seconds}s)\n${output}`)
      resolve(status === 0 ? [] : (step.failures?.(output) ?? [step.name]))
    })
  })
}

const failed = []
const waiting = [...steps]
let free = SLOTS
await new Promise((done) => {
  const fill = () => {
    if (waiting.length === 0 && free === SLOTS) return done()
    while (waiting.length > 0 && waiting[0].slots <= free) {
      const step = waiting.shift()
      free -= step.slots
      run(step).then((names) => {
        failed.push(...names)
        free += step.slots
        fill()
      })
    }
  }
  fill()
})

const total = single.length + batchedScripts
if (failed.length > 0) {
  if (process.env.GITHUB_ACTIONS) console.log(`::error::Failed: ${failed.join(', ')}`)
  console.error(`\ncheck: ${failed.length} of ${total} failed: ${failed.join(', ')}`)
  process.exit(1)
}
console.log(`\ncheck: all ${total} passed`)
