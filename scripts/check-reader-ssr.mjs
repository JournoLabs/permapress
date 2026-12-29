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
 * The same probe sends a request that names another path in `x-astro-path`, which must be refused
 * uncached (see `apps/reader/src/lib/pathOverride.ts`), and asks Astro's `/_image` for a file,
 * which must come back as it was: nothing here uses Astro's images, so nothing should decode one.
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
// Not an image, so a service that decodes what it is given fails on it.
const IMAGE_BYTES = 'not an image'
const missProbe = `
import { createServer, request } from 'node:http'
globalThis.fetch = async (input) => {
  if (String(input?.url ?? input).endsWith('/check-reader-ssr.png')) return new Response(${JSON.stringify(IMAGE_BYTES)})
  throw new TypeError('fetch refused in check-reader-ssr: ' + String(input?.url ?? input))
}
const { default: handler } = await import(${JSON.stringify(pathToFileURL(join(funcDir, handler)).href)})
// A handler that throws is a 500 on Vercel.
const server = createServer((req, res) => handler(req, res).catch(() => { res.statusCode = 500; res.end() }))
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const { port } = server.address()
const get = (path, headers = {}) => new Promise((ok, fail) => {
  const req = request({ host: '127.0.0.1', port, path, headers: { host: 'permapress.xyz', 'x-forwarded-host': 'permapress.xyz', 'x-forwarded-proto': 'https', ...headers } }, (res) => {
    let body = ''
    res.setEncoding('utf8')
    res.on('data', (chunk) => { body += chunk })
    res.on('end', () => ok({ path, status: res.statusCode, cache: res.headers['cache-control'] ?? null, body, notFoundPage: body.includes('Not found') }))
  })
  req.on('error', fail)
  req.end()
})
const results = []
for (const path of ${JSON.stringify(Object.keys(MISSES))}) results.push(await get(path))
const overrides = []
// Another page, a path no route matches, and Astro's own route.
for (const to of ['/identities/abc', '/a/b/c', '/_image']) overrides.push({ to, ...(await get('/posts/abc', { 'x-astro-path': to })) })
const image = await get('/_image?href=%2Fcheck-reader-ssr.png&w=1&f=webp')
server.close()
process.stdout.write('\\n@@MISSES@@' + JSON.stringify({ results, overrides, image }))
process.exit(0)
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
for (const { to, status, cache } of probed.overrides) {
  if (status === 400 && cache === 'no-store') continue
  refusals.push(
    `/posts/abc with x-astro-path ${to} answered ${status}, Cache-Control ${cache ?? 'unset'} (expected 400, no-store)`,
  )
}
if (probed.image.status !== 200 || probed.image.body !== IMAGE_BYTES) {
  refusals.push(
    `/_image answered ${probed.image.status} (${probed.image.body.slice(0, 120)}) (expected the file unchanged, not decoded)`,
  )
}

if (failed.length > 0 || unresolved.length > 0 || misses.length > 0 || refusals.length > 0) {
  for (const refusal of refusals) console.error(`✗ ${refusal}`)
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
  `✓ ${pages.length} pages and the entry load with require(esm) refused, runtime requires resolve, and ${missCount} unknown paths answer 404, x-astro-path is refused and /_image decodes nothing (${relative(process.cwd(), funcDir)})`,
)
