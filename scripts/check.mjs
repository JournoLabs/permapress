/**
 * The pre-landing check: type-check, lint, then every `test:*` script in package.json, as CI's
 * Tests job runs them. A new `test:*` script is picked up without editing this file. CI's builds
 * and the site SSR check stay in CI.
 *
 * Every step runs even after one fails; the exit code is 1 if any did, and the failures are
 * listed at the end.
 *
 *   bun run check
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const steps = ['type-check', 'lint', ...Object.keys(scripts).filter((name) => name.startsWith('test:'))]

const failed = []
for (const step of steps) {
  console.log(`\n── ${step}`)
  const { status } = spawnSync('bun', ['run', step], { stdio: 'inherit' })
  if (status !== 0) failed.push(step)
}

if (failed.length > 0) {
  console.error(`\ncheck: ${failed.length} of ${steps.length} failed: ${failed.join(', ')}`)
  process.exit(1)
}
console.log(`\ncheck: all ${steps.length} passed`)
