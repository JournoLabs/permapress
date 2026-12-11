/**
 * The code is MIT: LICENSE names the copyright holder, every tracked package.json declares MIT,
 * and the governance files a contributor reads first exist.
 * Run: bun scripts/test-licence.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const HOLDER = 'Yachtcopter LLC'

const licence = readFileSync('LICENSE', 'utf8')
assert.ok(licence.startsWith('MIT License\n'), 'LICENSE starts "MIT License"')
assert.match(licence, new RegExp(`^Copyright \\(c\\) 2024-2026 ${HOLDER}$`, 'm'))

for (const file of ['CONTRIBUTING.md', 'SECURITY.md', 'TRADEMARK.md']) {
  assert.ok(existsSync(file), `${file} exists`)
}

const manifests = execFileSync('git', ['ls-files', '*package.json'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
assert.ok(manifests.includes('package.json'), 'the root package.json is listed')
for (const file of manifests) {
  const { license } = JSON.parse(readFileSync(file, 'utf8')) as { license?: string }
  assert.equal(license, 'MIT', `${file} declares "license": "MIT"`)
}

const desktop = JSON.parse(readFileSync('apps/desktop/package.json', 'utf8')) as {
  build: { copyright: string; linux?: { maintainer?: string } }
}
assert.equal(desktop.build.copyright, `Copyright © 2024-2026 ${HOLDER}`)
assert.equal(desktop.build.linux?.maintainer, 'PermaPress <support@permapress.xyz>')

console.log(`ok: LICENSE, governance files and ${manifests.length} package.json files are MIT`)
