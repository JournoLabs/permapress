/**
 * The profiler's gate (0227, packages/app/src/helpers/perfProfile.ts). A production build of the
 * web app without `VITE_PERF_PROFILE=1` must not contain the profiler; a build with it must. Both
 * builds run in memory, so nothing is written to apps/web/dist. Then the switch rule for builds
 * that have the profiler: off until `?perf=1` or the stored switch.
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, type Rolldown } from 'vite'
import { decidePerfEnabled } from '../packages/app/src/helpers/perfProfile'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Strings only the profiler's module, its HUD and usePerfTrace put in a bundle. */
const MARKERS = ['__ppPerf', 'permapress.perf.session', 'permapress.perf.hudOpen', 'sinceMountMs']

async function bundleText(flag: '0' | '1'): Promise<string> {
  // Set explicitly, so a local .env can't change what the build is checking.
  process.env.VITE_PERF_PROFILE = flag
  const out = await build({
    configFile: path.join(root, 'apps/web/vite.config.ts'),
    mode: 'production',
    logLevel: 'error',
    build: { write: false },
  })
  const outputs = (Array.isArray(out) ? out : [out]) as Rolldown.RolldownOutput[]
  return outputs
    .flatMap((o) => o.output)
    .map((f) => (f.type === 'chunk' ? f.code : typeof f.source === 'string' ? f.source : ''))
    .join('\n')
}

const found = (text: string) => MARKERS.filter((m) => text.includes(m))

const off = await bundleText('0')
assert.deepEqual(found(off), [], 'a production build without VITE_PERF_PROFILE=1 contains the profiler')

const on = await bundleText('1')
assert.deepEqual(found(on), MARKERS, 'a production build with VITE_PERF_PROFILE=1 is missing the profiler')

// A build that has it: off by default; `?perf=` wins over storage; only '1' switches it on.
assert.equal(decidePerfEnabled({ query: null, stored: null }), false)
assert.equal(decidePerfEnabled({ query: null, stored: '1' }), true)
assert.equal(decidePerfEnabled({ query: '1', stored: null }), true)
assert.equal(decidePerfEnabled({ query: '0', stored: '1' }), false)
assert.equal(decidePerfEnabled({ query: null, stored: 'true' }), false)

console.log('perf gate: ok')
