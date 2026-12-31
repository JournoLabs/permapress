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
 * It also requests paths no record answers. A page that returns an empty 404 gets Astro's 404
 * page, and when that page is prerendered Astro fetches it from the request's own origin. The
 * function doesn't trust the Host header, so that origin is localhost, the fetch fails and the
 * path answers 500. The probe runs the function on a plain socket, as Vercel does, with fetch
 * refused, and expects each path to answer 404 with the Not found page and its negative cache: a
 * post route's own ten seconds (0290), or the 404 page's two minutes.
 *
 * With fetch refused, a page that needs a record throws. Each kind of address that does must answer
 * the error page, 500 and uncached, and not another route's 404.
 *
 * The same probe sends a request that names another path in `x-astro-path`, which must be refused
 * uncached (see `apps/reader/src/lib/pathOverride.ts`), and asks for Astro's `/_image`, which must
 * be a 404: nothing here uses Astro's images, so it isn't one of the Reader's routes (0357).
 *
 * The function must also be set to run on Node 22, which the build pins (`astro.config.mjs`): left
 * alone, the adapter names the runtime that ran the build.
 *
 * The checks above run on the machine that built the function, where that machine's native binaries
 * load. Vercel's is x64 Linux, so each native package must have its binary for that too. A plain
 * build on a Mac fails this; scripts/deploy-vercel installs both.
 *
 * Run after `SITE_PERMAPRESS=on bun run build:reader` (or `vercel build`):
 *   bun run check:reader-ssr [path/to/.vercel/output]
 * With no path it uses .vercel/output, then apps/reader/.vercel/output.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { builtinModules, createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { findReaderFunction, missingLinuxBinaries } from './reader-function.mjs'

const built = findReaderFunction(process.argv[2])

// Checked from a copy outside the repository. In place, a package missing from the function would
// resolve from the checkout's node_modules, which Vercel won't have.
const funcDir = realpathSync(mkdtempSync(join(tmpdir(), 'check-reader-ssr-')))
process.on('exit', () => rmSync(funcDir, { recursive: true, force: true }))
cpSync(built.funcDir, funcDir, { recursive: true, verbatimSymlinks: true })
const handler = join(funcDir, relative(built.funcDir, built.handler))

const RUNTIME = 'nodejs22.x'
// The pages are chunks beside the entry, which imports each on its first request.
const chunksDir = join(handler, '../chunks')
const chunks = readdirSync(chunksDir, { recursive: true })
  .filter((file) => file.endsWith('.mjs'))
  .map((file) => join(chunksDir, file))
  .sort()
if (chunks.length === 0) {
  console.error(`No server modules in ${chunksDir}.`)
  process.exit(1)
}

// Import the entry and every chunk in one child, so each failure is reported, not just the first.
const probe = `
const modules = ${JSON.stringify([handler, ...chunks].map((p) => pathToFileURL(p).href))}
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

// `require('x')`, `createRequire(import.meta.url)('x')` however the minifier names it, or Rolldown's
// helper for a package it left external: `__require('x')` and `(__require())('x')`.
const RUNTIME_REQUIRE =
  /(?:\b(?:__)?require(?:\$\d+)?(?:\(\)\))?|\(import\.meta\.url\))\(\s*(["'])([^"'.][^"']*)\1\s*\)/g
// Doc comments show how to require a package. Only whole lines, so no string is cut.
const DOC_COMMENT_LINE = /^\s*\*.*$/gm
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
const serverDir = join(handler, '..')
const unresolved = []
for (const file of readdirSync(serverDir, { recursive: true })) {
  if (!file.endsWith('.mjs')) continue
  const path = join(serverDir, file)
  const requireFrom = createRequire(path)
  const source = readFileSync(path, 'utf8').replace(DOC_COMMENT_LINE, '')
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
    if (!target?.startsWith(funcDir + sep)) unresolved.push({ file: relative(funcDir, path), specifier })
  }
}

// Paths no record answers, each reaching a different server-rendered route, and one no route matches,
// with the Cache-Control each answers.
const NEGATIVE_CACHE = 'public, s-maxage=120, stale-while-revalidate=600'
const POST_NEGATIVE_CACHE = 'public, s-maxage=10'
const MISSES = {
  '/abc': NEGATIVE_CACHE,
  '/nonexistent-page': NEGATIVE_CACHE,
  '/abc-12345678x': NEGATIVE_CACHE,
  '/abc/def': POST_NEGATIVE_CACHE,
  '/abc/def/v/ghi': NEGATIVE_CACHE,
  '/posts/abc': POST_NEGATIVE_CACHE,
  '/identities/abc': NEGATIVE_CACHE,
  '/a/b/c': NEGATIVE_CACHE,
}
const missCount = Object.keys(MISSES).length
// The directories, and an address of each kind of record, which can't be read here.
const FAILED_READS = [
  '/network',
  '/posts',
  '/publications',
  '/identities',
  '/abc-12345678',
  '/abc-12345678/def-12345678',
  '/abc-12345678/def-12345678/v/12345678-1790000000',
  '/posts/def-12345678',
  '/posts/def-12345678/v/12345678-1790000000',
  '/identities/abc-12345678',
  '/portfolios/abc-12345678',
]
const missProbe = `
import { request } from 'node:http'
const { serveReaderFunction } = await import(${JSON.stringify(new URL('./reader-function.mjs', import.meta.url).href)})
globalThis.fetch = async (input) => { throw new TypeError('fetch refused in check-reader-ssr: ' + String(input?.url ?? input)) }
const server = await serveReaderFunction(${JSON.stringify(handler)})
const { port } = server.address()
const get = (path, headers = {}) => new Promise((ok, fail) => {
  const req = request({ host: '127.0.0.1', port, path, headers: { host: 'permapress.xyz', 'x-forwarded-host': 'permapress.xyz', 'x-forwarded-proto': 'https', ...headers } }, (res) => {
    let body = ''
    res.setEncoding('utf8')
    res.on('data', (chunk) => { body += chunk })
    res.on('end', () => ok({ path, status: res.statusCode, cache: res.headers['cache-control'] ?? null, notFoundPage: body.includes('Not found'), errorPage: /<h1[^>]*>This page could not be loaded</.test(body) }))
  })
  req.on('error', fail)
  req.end()
})
const results = []
for (const path of ${JSON.stringify(Object.keys(MISSES))}) results.push(await get(path))
const failures = await Promise.all(${JSON.stringify(FAILED_READS)}.map((path) => get(path)))
const overrides = []
// Another page, a path no route matches, and Astro's own route.
for (const to of ['/identities/abc', '/a/b/c', '/_image']) overrides.push({ to, ...(await get('/posts/abc', { 'x-astro-path': to })) })
const image = await get('/_image?href=%2Fcheck-reader-ssr.png&w=1&f=webp')
server.close()
// Exiting before the pipe has taken it all cuts it short.
process.stdout.write('\\n@@MISSES@@' + JSON.stringify({ results, failures, overrides, image }), () => process.exit(0))
`
const missOut = execFileSync(process.execPath, ['--no-experimental-require-module', '--input-type=module', '-e', missProbe], {
  cwd: funcDir,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
})
const probed = JSON.parse(missOut.slice(missOut.lastIndexOf('@@MISSES@@') + '@@MISSES@@'.length))
const misses = probed.results.filter(
  (r) => r.status !== 404 || r.cache !== MISSES[r.path] || !r.notFoundPage,
)
const refusals = []
if (built.runtime !== RUNTIME) refusals.push(`the function's runtime is ${built.runtime} (expected ${RUNTIME})`)
for (const { to, status, cache } of probed.overrides) {
  if (status === 400 && cache === 'no-store') continue
  refusals.push(
    `/posts/abc with x-astro-path ${to} answered ${status}, Cache-Control ${cache ?? 'unset'} (expected 400, no-store)`,
  )
}
for (const { path, status, cache, errorPage } of probed.failures) {
  if (status === 500 && cache === 'no-store' && errorPage) continue
  refusals.push(
    `${path}, unread, answered ${status}, Cache-Control ${cache ?? 'unset'}${errorPage ? '' : ', without the error page'} (expected 500, no-store)`,
  )
}
for (const name of missingLinuxBinaries(funcDir)) {
  refusals.push(
    `${name} isn't in the function, so Vercel can't load it. Install with --os=linux --cpu=x64 beside this machine's (see scripts/deploy-vercel)`,
  )
}
if (probed.image.status !== 404) refusals.push(`/_image answered ${probed.image.status} (expected 404)`)

if (failed.length > 0 || unresolved.length > 0 || misses.length > 0 || refusals.length > 0) {
  for (const refusal of refusals) console.error(`✗ ${refusal}`)
  for (const { module, error } of failed) {
    console.error(`✗ ${relative(funcDir, new URL(module).pathname)}\n  ${error.split('\n')[0].replaceAll(funcDir + '/', '')}`)
  }
  for (const { file, specifier } of unresolved) {
    console.error(`✗ ${file}\n  requires '${specifier}' at runtime, which isn't in the function`)
  }
  if (failed.length > 0) {
    console.error(`\n${failed.length} of ${chunks.length + 1} server modules fail to load as Vercel runs them.`)
  }
  if (unresolved.length > 0) {
    console.error(
      `\n${unresolved.length} runtime require(s) don't resolve inside the function. Import the package ` +
        'statically from the Reader so Vercel traces it (see apps/reader/src/lib/query.ts).',
    )
  }
  for (const { path, status, cache, notFoundPage } of misses) {
    console.error(`✗ ${path}\n  answered ${status}, Cache-Control ${cache ?? 'unset'} (expected ${MISSES[path]})${notFoundPage ? '' : ', without the Not found page'}`)
  }
  if (misses.length > 0) {
    console.error(
      `\n${misses.length} of ${missCount} unknown paths don't answer 404 with the Not found page and ` +
        'the Cache-Control expected.',
    )
  }
  process.exit(1)
}
console.log(
  `✓ the entry and ${chunks.length} chunks load with require(esm) refused, runtime requires resolve, and ${missCount} unknown paths answer 404, ${FAILED_READS.length} unread pages answer 500 uncached, x-astro-path is refused and /_image is a 404 (${relative(process.cwd(), built.funcDir)})`,
)
