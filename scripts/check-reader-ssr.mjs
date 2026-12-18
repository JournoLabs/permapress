/**
 * Loads every page of the built Reader function the way Vercel's runtime does: from the
 * function's own traced node_modules, with require(esm) refused. Bun and recent Node both
 * allow require(esm), so a CJS dependency that require()s an ESM-only package (sanitize-html
 * → htmlparser2 12) builds and runs locally, then 500s every SSR route in production.
 *
 * Loading is not running, so it also resolves every require() the bundle makes at runtime with
 * a literal specifier, from the function's own files. Vercel's tracing cannot follow
 * `createRequire(import.meta.url)('…')`, so a package reached only that way (`@seedprotocol/eas`
 * 0.7.9 → undici) is left out of the function and the route 500s on its first request.
 *
 * Run after `bun run build:reader` (or `vercel build`):
 *   bun run check:reader-ssr [path/to/.vercel/output]
 * With no path it uses .vercel/output, then apps/reader/.vercel/output.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { builtinModules, createRequire } from 'node:module'
import { join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const candidates = process.argv[2]
  ? [process.argv[2]]
  : ['.vercel/output', 'apps/reader/.vercel/output']
const funcDir = candidates
  .map((dir) => resolve(dir, 'functions/_render.func'))
  .find((dir) => existsSync(join(dir, '.vc-config.json')))
if (!funcDir) {
  console.error(`No built Reader function under ${candidates.join(' or ')}. Run \`bun run build:reader\` first.`)
  process.exit(1)
}

const { handler } = JSON.parse(readFileSync(join(funcDir, '.vc-config.json'), 'utf8'))
const pagesDir = join(funcDir, handler, '../pages')
const pages = readdirSync(pagesDir, { recursive: true })
  .filter((file) => file.endsWith('.mjs'))
  .map((file) => join(pagesDir, file))
  .sort()
if (pages.length === 0) {
  console.error(`No page modules in ${pagesDir}.`)
  process.exit(1)
}

// Import the entry and every page in one child, so each failure is reported, not just the first.
const probe = `
const modules = ${JSON.stringify([join(funcDir, handler), ...pages].map((p) => pathToFileURL(p).href))}
const results = await Promise.allSettled(modules.map((m) => import(m)))
const failed = results.flatMap((r, i) => r.status === 'rejected'
  ? [{ module: modules[i], error: (r.reason?.code ? r.reason.code + ': ' : '') + String(r.reason?.message ?? r.reason) }]
  : [])
process.stdout.write(JSON.stringify(failed))
`
const failed = JSON.parse(
  execFileSync(process.execPath, ['--no-experimental-require-module', '--input-type=module', '-e', probe], {
    cwd: funcDir,
    encoding: 'utf8',
  }),
)

// `require('x')`, or `createRequire(import.meta.url)('x')` however the minifier names it.
const RUNTIME_REQUIRE = /(?:\brequire|\(import\.meta\.url\))\(\s*(["'])([^"'.][^"']*)\1\s*\)/g
// `const r = createRequire(import.meta.url)`, called later as `r('x')`.
const REQUIRE_BINDING = /\b([A-Za-z_$][\w$]*)\s*=\s*[A-Za-z_$][\w$.]*\(import\.meta\.url\)/g
const callsOf = (name) =>
  new RegExp(`(?<![\\w$.])${name.replaceAll('$', '\\$')}\\(\\s*(["'])([^"'.][^"']*)\\1\\s*\\)`, 'g')

// A one-letter binding also matches unrelated calls (`r("click")`), so a call through a binding
// counts only when it names a package this checkout has installed. Bun's store is
// node_modules/.bun/<name with / as +>@<version>.
const bunStore = existsSync('node_modules/.bun') ? readdirSync('node_modules/.bun') : []
function installed(specifier) {
  const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
  return existsSync(join('node_modules', name)) || bunStore.some((dir) => dir.startsWith(`${name.replace('/', '+')}@`))
}

const builtins = new Set(builtinModules)
const serverDir = join(funcDir, handler, '..')
const unresolved = []
for (const file of readdirSync(serverDir, { recursive: true })) {
  if (!file.endsWith('.mjs')) continue
  const path = join(serverDir, file)
  const requireFrom = createRequire(path)
  const source = readFileSync(path, 'utf8')
  const specifiers = [...source.matchAll(RUNTIME_REQUIRE)].map((m) => m[2])
  for (const [, name] of source.matchAll(REQUIRE_BINDING)) {
    specifiers.push(...[...source.matchAll(callsOf(name))].map((m) => m[2]).filter(installed))
  }
  for (const specifier of new Set(specifiers)) {
    if (specifier.startsWith('node:') || builtins.has(specifier.split('/')[0])) continue
    let target = null
    try {
      target = requireFrom.resolve(specifier)
    } catch {}
    // Resolution walks up past the function into the repo's node_modules, which Vercel won't have.
    if (!target?.startsWith(funcDir + sep)) unresolved.push({ file: relative(funcDir, path), specifier })
  }
}

if (failed.length > 0 || unresolved.length > 0) {
  for (const { module, error } of failed) {
    console.error(`✗ ${relative(funcDir, new URL(module).pathname)}\n  ${error.split('\n')[0].replaceAll(funcDir + '/', '')}`)
  }
  for (const { file, specifier } of unresolved) {
    console.error(`✗ ${file}\n  requires '${specifier}' at runtime, which isn't in the function`)
  }
  if (failed.length > 0) {
    console.error(`\n${failed.length} of ${pages.length + 1} server modules fail to load as Vercel runs them.`)
  }
  if (unresolved.length > 0) {
    console.error(
      `\n${unresolved.length} runtime require(s) don't resolve inside the function. Import the package ` +
        'statically from the Reader so Vercel traces it (see apps/reader/src/lib/query.ts).',
    )
  }
  process.exit(1)
}
console.log(
  `✓ ${pages.length} pages and the entry load with require(esm) refused, and runtime requires resolve (${relative(process.cwd(), funcDir)})`,
)
