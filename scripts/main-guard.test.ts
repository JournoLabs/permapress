// main-guard opens one issue per commit, however many it has opened before (0190). It runs here
// with --dry-run and a fake gh.
import { afterAll, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'main-guard-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const before = 'a'.repeat(40)
const after = 'b'.repeat(40)
// Every commit is off staging and has no Deployment, so each push is reported.
writeFileSync(
  join(dir, 'gh'),
  `#!/usr/bin/env bash
case "$*" in
  *"/compare/"*) echo diverged ;;
  *"/issues?"*) cat "$TITLES" ;;
esac
`,
)
chmodSync(join(dir, 'gh'), 0o755)

// More titles than a pipe holds: a reader that stops at a match kills the writer.
const others = Array.from({ length: 6000 }, (_, i) => `main moved outside promote: ${String(i).padStart(7, '0')}`)

function push(titles: string[]) {
  const listing = join(dir, 'titles')
  writeFileSync(listing, titles.map((title) => `${title}\n`).join(''))
  return spawnSync('bash', [join(import.meta.dir, 'main-guard'), '--dry-run', 'push', before, after, 'false', 'someone'], {
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, REPO: 'example/repo', TITLES: listing, MAIN_GUARD_RETRY_SECONDS: '0' },
    encoding: 'utf8',
  })
}

test('a reported commit is found ahead of a long list', () => {
  const r = push([`main moved outside promote: ${after.slice(0, 7)}`, ...others])
  expect(r.stdout).toContain('Already reported: main moved outside promote: bbbbbbb')
  expect(r.status).toBe(0)
})

test.each([
  ['no issues', []],
  ['a long list', others],
])('a new commit is reported with %s', (_, titles) => {
  const r = push(titles)
  expect(r.stdout).toContain('Would open: main moved outside promote: bbbbbbb')
  expect(r.status).toBe(1)
})
