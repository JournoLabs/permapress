/**
 * @permapress/reader-ui and @permapress/imprint stay publishable: what `bun pm pack` would ship holds
 * every file their exports, imports and Tailwind sources name, no tests, and imports nothing the
 * package doesn't declare. A package that imports an undeclared one works in this monorepo and
 * breaks once installed from npm.
 * Run: bun scripts/test-packages.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { dirname, join, normalize, relative } from 'node:path'

type Manifest = {
  name: string
  private?: boolean
  description?: string
  repository?: { url?: string; directory?: string }
  files?: string[]
  sideEffects?: string[] | boolean
  exports?: Record<string, string>
  imports?: Record<string, string | Record<string, string>>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

const PACKAGES: { dir: string; mustShip: string[] }[] = [
  {
    dir: 'packages/reader-ui',
    mustShip: [
      'fonts/Geist-Variable.woff2',
      'fonts/GeistMono-Variable.woff2',
      'fonts/OFL.txt',
      'styles.css',
      'host.css',
      'CHANGELOG.md',
      'LICENSE',
    ],
  },
  { dir: 'packages/imprint', mustShip: ['CHANGELOG.md', 'LICENSE'] },
]

const isTest = (file: string) => /\.test\.[cm]?[jt]sx?$/.test(file)

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

function packed(dir: string): string[] {
  const out = execFileSync('bun', ['pm', 'pack', '--dry-run'], { cwd: dir, encoding: 'utf8' })
  return out
    .split('\n')
    .map((line) => /^packed \S+ (.+)$/.exec(line.trim())?.[1])
    .filter((file): file is string => Boolean(file))
}

function targets(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (value && typeof value === 'object') return Object.values(value).flatMap(targets)
  return []
}

/** A bare specifier's package name: `@scope/name` or `name`. */
function packageName(specifier: string): string {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

const SPECIFIER =
  /(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;])import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|@import\s+['"]([^'"]+)['"]/gm

/** Comments mention imports in prose (`@import 'tailwindcss'` in a sheet's header), so drop them. */
const COMMENT = /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm

function specifiers(source: string): string[] {
  return [...source.replace(COMMENT, '$1').matchAll(SPECIFIER)].map(
    (match) => match.slice(1).find(Boolean) as string,
  )
}

for (const { dir, mustShip } of PACKAGES) {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest
  const where = manifest.name

  assert.equal(manifest.private, true, `${where} stays "private": true until its first publish`)
  assert.ok(manifest.description, `${where} has a description`)
  assert.ok(manifest.repository?.url, `${where} has repository.url`)
  assert.equal(manifest.repository?.directory, dir, `${where} has repository.directory "${dir}"`)
  assert.ok(Array.isArray(manifest.files), `${where} lists its files`)
  assert.ok(manifest.sideEffects !== undefined, `${where} declares sideEffects`)

  const shipped = packed(dir)
  for (const file of shipped) assert.ok(!isTest(file), `${where} ships no test file: ${file}`)

  const named = [...targets(manifest.exports), ...targets(manifest.imports)].map((t) =>
    normalize(t),
  )
  for (const file of [...named, ...mustShip]) {
    assert.ok(shipped.includes(file), `${where} ships ${file}`)
  }

  const sources = walk(join(dir, 'src')).filter((file) => !isTest(file))
  for (const file of sources) {
    if (!/\.(tsx?|css)$/.test(file)) continue
    assert.ok(shipped.includes(relative(dir, file)), `${where} ships ${relative(dir, file)}`)
  }

  const declared = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ])
  const css = readdirSync(dir).filter((name) => name.endsWith('.css')).map((name) => join(dir, name))
  const stylesDir = join(dir, 'styles')
  if (existsSync(stylesDir)) css.push(...walk(stylesDir).filter((file) => file.endsWith('.css')))

  for (const file of [...sources, ...css]) {
    for (const specifier of specifiers(readFileSync(file, 'utf8'))) {
      const at = `${relative('.', file)} imports "${specifier}"`
      if (specifier.startsWith('.')) {
        const target = normalize(join(dirname(file), specifier))
        assert.ok(!relative(dir, target).startsWith('..'), `${at}, outside ${where}`)
      } else if (specifier.startsWith('#')) {
        assert.ok(manifest.imports?.[specifier], `${at}, not in its "imports"`)
      } else if (specifier.startsWith('node:') || builtinModules.includes(specifier)) {
        continue
      } else {
        assert.ok(declared.has(packageName(specifier)), `${at}, which ${where} doesn't declare`)
      }
    }
  }
}

console.log('test-packages: ok')
