/**
 * Runs the built Reader function under each kind of settings, against a stub network on loopback
 * (`reader-stub-network.mjs`), and reads its pages: a site shows what its settings say (0357), and
 * permapress.xyz's answers every route it has.
 *
 * `checkSite` only needs an address and what to expect of it, so it can read a server started some
 * other way. `findTarget`, `command`, `containerCommand` and `startReader` are the parts that know
 * how a server is started. A target with `checksAtStart` is `server.mjs`, run one way or another:
 * it exits rather than serve what it can't.
 *
 * Run after `SITE_PERMAPRESS=on bun run build:reader` (or `vercel build`):
 *   bun run check:reader-scope [path/to/.vercel/output]
 * A runtime `SITE_SCOPE` or `SITE_PERMAPRESS` is read in place of the build's settings.
 *
 * The Node build (`bun run build:reader:node`) records no settings and is never permapress.xyz. It
 * is started as its owner starts it, by `apps/reader/server.mjs`:
 *   bun run check:reader-node
 * A branding file of mode 000 is one of its cases, so don't run that as root, who can read it.
 *
 * An image (`deploy/self-host/Dockerfile`) is run as the same sites, each in a container with a
 * read-only file system and no capabilities, kept off the network by the same guard:
 *   bun run check:reader-image <image>
 */
import { execFile, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { seedSchemaUid } from '@seedprotocol/eas/lite'
import { findReaderFunction } from './reader-function.mjs'
import { startStubNetwork, versionUidOf } from './reader-stub-network.mjs'

/** How many sites run side by side. */
const AT_ONCE = 4
// Generous: a container can be slow to start on a loaded machine.
const START_MS = 120_000
const REQUEST_MS = 60_000

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
/** The name a container reaches this machine by, where the stub is. */
export const STUB_FROM_CONTAINER = 'host.docker.internal'

// ---------------------------------------------------------------------------------------------
// The network: the owner's titles A and B, a stranger's title, a portfolio each, and 510 newer
// posts by strangers, so a read of the network's newest 500 misses the owner's posts. Newer still
// are the records the runs hide.

const OWNER = `0x${'1'.repeat(40)}`
const STRANGER = `0x${'2'.repeat(40)}`
const EPOCH = 1_790_000_000

export const uid = (label) => `0x${createHash('sha256').update(label).digest('hex')}`
const tx = (label) => createHash('sha256').update(label).digest('base64url')
const slug = (words) => words.toLowerCase().replaceAll(' ', '-')

export const seeds = []
export const bodies = {}
/** By label: each record's uid and `{slug}-{trunc}` segment. */
const records = {}

function record(label, schema, attester, name, at, data = {}, later) {
  const id = uid(label)
  const named =
    schema === 'post'
      ? { title: name }
      : schema === 'identity'
        ? { name, display_name: name }
        : { name }
  const first = { ...named, slug: slug(name), ...data }
  seeds.push({
    uid: id,
    schema,
    attester,
    ...(later
      ? { versions: [{ time: EPOCH + at, data: first }, { time: EPOCH + at + 60, data: { ...first, ...later } }] }
      : { time: EPOCH + at, data: first }),
  })
  records[label] = { uid: id, name, segment: `${slug(name)}-${id.slice(2, 10)}`, at: EPOCH + at }
  return id
}

/** A post with a body on the gateway, published twice so it has an earlier version. */
function post(label, attester, name, at, data) {
  const body = `<p>${name}, the body.</p>`
  bodies[tx(label)] = body
  const html = uid(`${label}:html`)
  seeds.push({ uid: html, schema: 'html', attester, time: EPOCH + at, data: { storage_transaction_id: tx(label) } })
  record(label, 'post', attester, name, at, { summary: `${name}, in short.`, html, ...data }, { summary: `${name}, updated.` })
}

const identity = (label, attester, name) => record(label, 'identity', attester, name, 50)
identity('ada', OWNER, 'Ada Adminson')
identity('ana', STRANGER, 'Ana Authorly')
identity('bea', OWNER, 'Bea Otherton')
identity('sam', STRANGER, 'Sam Forger')
identity('hid', STRANGER, 'Harriet Hidden')
identity('fred', STRANGER, 'Fred Filler')

record('a', 'publication', OWNER, 'Alpha Review', 100, { admin_identity_ids: [uid('ada')] })
// Beta has a site of its own, which search engines are told has the originals (0361).
const BETA_SITE = 'https://beta.example.com'
record('b', 'publication', OWNER, 'Beta Quarterly', 101, { home_address: BETA_SITE })
// The stranger's title claims an address that some sites below are at.
record('t', 'publication', STRANGER, 'Stranger Times', 102, { home_address: 'https://net.example.org' })
record('h', 'publication', STRANGER, 'Hushed Herald', 103)

post('inA', OWNER, 'Alpha dispatch', 200, { publication: uid('a'), author_identity_ids: [uid('ana'), uid('ada')] })
post('inB', OWNER, 'Beta dispatch', 201, { publication: uid('b'), author_identity_ids: [uid('bea'), uid('ana')] })
post('loose', OWNER, 'Loose leaf', 202, { author_identity_ids: [uid('bea')] })
post('inT', STRANGER, 'Stranger bulletin', 203, { publication: uid('t'), author_identity_ids: [uid('ana')] })
// The stranger's post naming the owner: it says it is in A, and that Ada wrote it.
post('forged', STRANGER, 'Forged bulletin', 204, { publication: uid('a'), author_identity_ids: [uid('ada'), uid('sam')] })

for (let n = 0; n < 510; n++) {
  record(`filler${n}`, 'post', STRANGER, `Filler ${n}`, 1000 + n, { author_identity_ids: [uid('fred')] })
}

post('buried', OWNER, 'Buried dispatch', 2000, { publication: uid('a'), author_identity_ids: [uid('ana')] })
post('inH', STRANGER, 'Hushed bulletin', 2001, { publication: uid('h'), author_identity_ids: [uid('fred')] })
post('byHidden', STRANGER, 'Harriet column', 2002, { publication: uid('t'), author_identity_ids: [uid('hid')] })

const clip = (label, attester, data) => {
  seeds.push({ uid: uid(label), schema: 'portfolio_clip', attester, time: EPOCH + 3000, data })
  return uid(label)
}
const portfolio = (label, attester, name, clips) => {
  const section = uid(`${label}:section`)
  seeds.push({
    uid: section,
    schema: 'portfolio_section',
    attester,
    time: EPOCH + 3000,
    data: { name: 'Work', layout: 'list', order: 'manual', clip_portfolio_clip_ids: clips },
  })
  record(label, 'portfolio', attester, name, 3001, { section_portfolio_section_ids: [section] })
}
const pins = (post) => ({ kind: 'post', post: uid(post), url: `https://example.com/${post}` })
portfolio('portfolio', OWNER, 'Olive Owner', [
  clip('clipA', OWNER, pins('inA')),
  clip('clipB', OWNER, pins('inB')),
  clip('clipBuried', OWNER, { ...pins('buried'), note: 'A note on the buried one' }),
])
portfolio('strangerPortfolio', STRANGER, 'Stan Strangeways', [
  clip('clipOut', STRANGER, { kind: 'page', url: 'https://example.com/out', title: 'Elsewhere', outlet: 'The Outlet' }),
])

const at = (label) => `/${records[label].segment}`
export const paths = {
  a: at('a'),
  b: at('b'),
  t: at('t'),
  h: at('h'),
  inA: `${at('a')}${at('inA')}`,
  inB: `${at('b')}${at('inB')}`,
  inT: `${at('t')}${at('inT')}`,
  inH: `${at('h')}${at('inH')}`,
  buried: `${at('a')}${at('buried')}`,
  byHidden: `${at('t')}${at('byHidden')}`,
  loose: `/posts/${records.loose.segment}`,
}
const host = (label) => `/posts/${records[label].segment}`
const person = (label) => `/identities/${records[label].segment}`
const portfolioAt = (label) => `/portfolios/${records[label].segment}`
/** The address of a post's first Publish (0253). */
const earlier = (label) => `/v/${versionUidOf(uid(label), 0).slice(2, 10)}-${records[label].at}`
const live = (label) => `/posts/live?post=${uid(label)}`

// ---------------------------------------------------------------------------------------------
// Reading a site

const meta = (html, name) =>
  new RegExp(`<(?:meta|link)[^>]*(?:property|name|rel)="${name}"[^>]*?(?:content|href)="([^"]*)"`).exec(html)?.[1]
const inside = (html, tag) =>
  [...html.matchAll(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`, 'g'))].map((match) => match[0]).join('')

async function get(baseUrl, path) {
  const response = await fetch(new URL(path, baseUrl), { redirect: 'manual', signal: AbortSignal.timeout(REQUEST_MS) })
  return { response, body: await response.text() }
}

/**
 * Requests each page of `expectations.pages` in order and returns what didn't hold. A page is
 * `{ path }` with any of: `status` (200 when left out; `'error'` for any 5xx), `cache`, `location`, `has` and
 * `lacks` (strings or patterns), `order` (strings, in that order), `within` (a tag's name to what
 * its elements hold), `noindex`, `origin` (of canonical, og:url and og:image), `canonical` (the
 * exact address of canonical and og:url), and `card` (its share image is a PNG).
 * `expectations.every` is checked of every HTML page, after `strip` is taken out of it.
 */
export async function checkSite(baseUrl, { pages, every = {} }) {
  const failures = []
  const holds = (html, wanted) => (wanted instanceof RegExp ? wanted.test(html) : html.includes(wanted))
  for (const page of pages) {
    const fail = (why) => failures.push(`${page.path}: ${why}`)
    try {
      const { response, body } = await get(baseUrl, page.path)
      const status = page.status ?? 200
      if (status === 'error' ? response.status < 500 : response.status !== status) {
        fail(`answered ${response.status}, expected ${status}`)
        continue
      }
      if (page.cache !== undefined) {
        const found = response.headers.get('cache-control')
        if (found !== page.cache) fail(`Cache-Control is ${found}, expected ${page.cache}`)
      }
      if (page.location !== undefined) {
        const found = response.headers.get('location')
        if (found !== page.location) fail(`redirected to ${found}, expected ${page.location}`)
      }
      if (!response.headers.get('content-type')?.startsWith('text/html')) continue
      const read = (every.strip ?? []).reduce((html, part) => html.replaceAll(part, ''), body)
      for (const wanted of [...(page.has ?? []), ...(status === 200 ? (every.has ?? []) : [])]) {
        if (!holds(body, wanted)) fail(`lacks ${wanted}`)
      }
      for (const unwanted of [...(page.lacks ?? []), ...(every.lacks ?? [])]) {
        if (holds(read, unwanted)) fail(`has ${unwanted}`)
      }
      for (const [tag, wanted] of Object.entries(page.within ?? {})) {
        if (!inside(body, tag).includes(wanted)) fail(`its <${tag}> lacks ${wanted}`)
      }
      const places = (page.order ?? []).map((words) => body.indexOf(words))
      if (places.some((place, i) => place < 0 || place < places[i - 1])) fail(`lacks, in order, ${page.order.join(', ')}`)
      const noindex = meta(body, 'robots') === 'noindex'
      if ((page.noindex ?? every.noindex) !== undefined && noindex !== (page.noindex ?? every.noindex)) {
        fail(noindex ? 'asks not to be indexed' : 'lets search engines index it')
      }
      if (page.origin) {
        for (const name of ['canonical', 'og:url', 'og:image']) {
          if (!meta(body, name)?.startsWith(`${page.origin}/`)) fail(`${name} is ${meta(body, name)}`)
        }
      }
      if (page.canonical) {
        for (const name of ['canonical', 'og:url']) {
          if (meta(body, name) !== page.canonical) fail(`${name} is ${meta(body, name)}, expected ${page.canonical}`)
        }
      }
      if (page.card) {
        const card = new URL(meta(body, 'og:image') ?? '/no-card', baseUrl)
        const drawn = await fetch(new URL(card.pathname + card.search, baseUrl), {
          signal: AbortSignal.timeout(REQUEST_MS),
        })
        await drawn.arrayBuffer()
        if (drawn.status !== 200 || drawn.headers.get('content-type') !== 'image/png') {
          fail(`its share image ${card.pathname} answered ${drawn.status}`)
        }
      }
    } catch (error) {
      fail(error.message)
    }
  }
  return failures
}

// ---------------------------------------------------------------------------------------------
// Starting a build

/**
 * What `startReader` starts: the Vercel build's function, the Node build by its start script, or an
 * image of that build.
 */
function findTarget(args) {
  if (args.includes('--image')) return findImage(args[args.indexOf('--image') + 1])
  if (!args.includes('--node')) return { kind: 'vercel', ...findReaderFunction(args[0]) }
  const entry = file('../apps/reader/dist/server/entry.mjs')
  if (!existsSync(entry)) {
    console.error(`No Node build at ${entry}. Run \`bun run build:reader:node\` first.`)
    process.exit(1)
  }
  return { kind: 'node', checksAtStart: true, server: file('../apps/reader/server.mjs') }
}

/** An image, with the version and commit its labels say it was built from. */
function findImage(image) {
  const found = image && spawnSync('docker', ['image', 'inspect', '--format', '{{json .Config}}', image])
  if (!found || found.status !== 0) {
    console.error(image ? `No image ${image}: ${found.stderr ?? found.error}` : 'Name an image after --image.')
    process.exit(1)
  }
  const { Labels: labels, User: user, Healthcheck: healthcheck } = JSON.parse(found.stdout)
  // No page shows either: with no capabilities, root is refused the same files as anyone.
  if (user !== '1000:1000' || !healthcheck) {
    console.error(`${image} runs as ${user || 'root'}, ${healthcheck ? 'with' : 'without'} a health check. Expected 1000:1000, with one.`)
    process.exit(1)
  }
  const built = {
    version: labels?.['org.opencontainers.image.version'],
    commit: labels?.['org.opencontainers.image.revision'],
  }
  return { kind: 'image', checksAtStart: true, image, built }
}

const running = new Set()
/** The containers and volumes this run has made and not yet removed, all named with `RUN`. */
const containers = new Set()
const volumes = new Set()
const RUN = `reader-check-${process.pid}-${Date.now().toString(36)}`
let made = 0

const stopAll = () => {
  for (const child of running) child.kill('SIGKILL')
  // Containers first: a volume in use can't be removed.
  if (containers.size) spawnSync('docker', ['rm', '--force', ...containers])
  if (volumes.size) spawnSync('docker', ['volume', 'rm', '--force', ...volumes])
}

const docker = promisify(execFile)

/** How each build is run, and what it prints once it serves, holding its port. */
function command(target, env) {
  const guard = ['--import', file('./test-network-guard.mjs')]
  const run = {
    file: process.execPath,
    env: { ...env, PATH: process.env.PATH, NODE_ENV: 'production' },
    port: (found) => Number(found[1]),
    stop: (child) => child.kill('SIGTERM'),
    /** How long after `stop` before SIGKILL. */
    stopMs: 5000,
    remove: () => {},
  }
  if (target.kind === 'node') {
    return {
      ...run,
      args: [...guard, target.server],
      // Not the app's folder: the script finds its own files.
      cwd: tmpdir(),
      env: { HOST: '127.0.0.1', PORT: '0', ...run.env },
      // The adapter's line has the port; the script's says `/health` answered.
      listening: /Server listening on \S+:(\d+)\s[\s\S]*Serving https:/,
    }
  }
  return {
    ...run,
    // As Vercel loads it.
    args: ['--no-experimental-require-module', ...guard, file('./reader-function.mjs'), target.handler],
    cwd: target.funcDir,
    listening: /@@PORT@@(\d+)\n/,
  }
}

/** A folder for a container to load the test network guard from, letting it reach the stub alone. */
export function guardFolder(scratch) {
  const dir = mkdtempSync(join(scratch, 'guard-'))
  chmodSync(dir, 0o755)
  const guard = join(dir, 'test-network-guard.mjs')
  const allowed = join(dir, 'test-network-allowlist.json')
  copyFileSync(file('./test-network-guard.mjs'), guard)
  writeFileSync(allowed, JSON.stringify({ hosts: [{ host: STUB_FROM_CONTAINER, reason: 'The stub network.' }] }))
  for (const path of [guard, allowed]) chmodSync(path, 0o644)
  return dir
}

/**
 * The arguments that give a container the branding folder, and the volume made for it, if one was.
 * Docker Desktop's bind mounts show a file of mode 000 as missing, so a folder whose files set
 * their own modes is a volume, filled by the image as root.
 */
async function mountBranding(image, dir, branding) {
  if (!Object.values(branding).some(Array.isArray)) {
    return { args: ['--mount', `type=bind,src=${dir},dst=/branding,readonly`] }
  }
  const volume = `${RUN}-volume-${++made}`
  volumes.add(volume)
  const filler = `${RUN}-filler-${made}`
  containers.add(filler)
  const files = Object.entries(branding).map(([name, given]) => {
    const [content, mode = 0o644] = Array.isArray(given) ? given : [given]
    return [name, Buffer.from(content).toString('base64'), mode]
  })
  const fill = `const { writeFileSync, chmodSync } = require('node:fs')
    for (const [name, content, mode] of JSON.parse(process.argv[1])) {
      writeFileSync('/branding/' + name, Buffer.from(content, 'base64'))
      chmodSync('/branding/' + name, mode)
    }`
  await docker('docker', [
    ...['run', '--rm', '--name', filler, '--network', 'none', '--user', '0', '--volume', `${volume}:/branding`],
    ...['--entrypoint', 'node', image, '-e', fill, JSON.stringify(files)],
  ])
  containers.delete(filler)
  return { args: ['--volume', `${volume}:/branding:ro`], volume }
}

/**
 * The image run as its owner might, locked down. Its settings go in an env file, and the port it
 * listens on is published on one of this machine's.
 */
async function containerCommand(target, env, branding) {
  const name = `${RUN}-${++made}`
  const given = { ...env, NODE_OPTIONS: '--import /guard/test-network-guard.mjs' }
  let mounted = { args: [] }
  // The image's own CACHE_DIR, which is the tmpfs.
  delete given.CACHE_DIR
  const dir = env.SITE_BRANDING_DIR
  if (dir !== undefined) {
    given.SITE_BRANDING_DIR = existsSync(dir) ? '/branding' : '/no-such-folder'
    if (existsSync(dir)) mounted = await mountBranding(target.image, dir, branding)
  }
  const envFile = join(target.scratch, `${name}.env`)
  writeFileSync(envFile, Object.entries(given).map((entry) => `${entry.join('=')}\n`).join(''))
  containers.add(name)
  return {
    file: 'docker',
    args: [
      ...['run', '--name', name, '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'],
      ...['--tmpfs', '/cache:uid=1000,gid=1000', '--add-host', `${STUB_FROM_CONTAINER}:host-gateway`],
      ...['--publish', '127.0.0.1::3000', '--env-file', envFile],
      ...['--mount', `type=bind,src=${target.guard},dst=/guard,readonly`],
      ...mounted.args,
      target.image,
    ],
    // The docker client's, none of which reaches the container.
    env: process.env,
    listening: /Serving https:/,
    async port() {
      const { stdout } = await docker('docker', ['port', name, '3000/tcp'])
      return Number(/:(\d+)\s*$/m.exec(stdout)?.[1])
    },
    // `docker stop` allows 5 s itself. SIGKILL here ends the client only; `remove` ends the
    // container.
    stopMs: 30_000,
    stop: (child) => docker('docker', ['stop', '-t', '5', name]).catch(() => child.kill('SIGKILL')),
    async remove() {
      await docker('docker', ['rm', '--force', name]).catch(() => {})
      containers.delete(name)
      if (!mounted.volume) return
      // One that can't be removed yet stays in the list, for `stopAll`.
      await docker('docker', ['volume', 'rm', '--force', mounted.volume]).then(
        () => volumes.delete(mounted.volume),
        () => {},
      )
    },
  }
}

/**
 * A server on a free port with these settings and no others, kept to loopback, or from a container
 * to the stub, by the tests' network guard. `baseUrl` is null when it didn't start. `branding` is
 * what's in the folder the settings name.
 */
async function startReader(target, settings, stub, cacheDir, branding) {
  const fromReader = (url) => (target.kind === 'image' ? url.replace('127.0.0.1', STUB_FROM_CONTAINER) : url)
  const env = {
    CACHE_DIR: cacheDir,
    PUBLIC_CHAIN_EAS_GRAPHQL_URL: fromReader(stub.easUrl),
    SEED_GATEWAY_READ_URL: fromReader(stub.gatewayUrl),
    ...settings,
  }
  const run = target.kind === 'image' ? await containerCommand(target, env, branding) : command(target, env)
  const child = spawn(run.file, run.args, { cwd: run.cwd, env: run.env, stdio: ['ignore', 'pipe', 'pipe'] })
  running.add(child)
  let output = ''
  let errors = ''
  child.stderr.on('data', (chunk) => (errors += chunk))
  const exited = new Promise((done) => child.on('close', done))
  const found = await new Promise((done) => {
    const timer = setTimeout(() => done(null), START_MS)
    child.stdout.on('data', (chunk) => {
      output += chunk
      const match = run.listening.exec(output)
      if (!match) return
      clearTimeout(timer)
      done(match)
    })
    void exited.then(() => {
      clearTimeout(timer)
      done(null)
    })
  })
  const port = found && (await run.port(found))
  return {
    baseUrl: port ? `http://127.0.0.1:${port}` : null,
    output: () => output,
    errors: () => errors,
    /** Null while it runs, or when a signal ended it. */
    exitCode: () => child.exitCode,
    async stop() {
      const force = setTimeout(() => child.kill('SIGKILL'), run.stopMs)
      await run.stop(child)
      await exited
      clearTimeout(force)
      running.delete(child)
      await run.remove()
    },
  }
}

// ---------------------------------------------------------------------------------------------
// What each kind of site should show

const CREDIT_LINK = /<a href="https:\/\/permapress\.xyz"[^>]*>Built with PermaPress<\/a>/g
/** What a portfolio's post clip names as its source. */
const CLIP_SOURCE = '<span><span aria-hidden="true"> · </span>PermaPress</span>'

const linkTo = (path) => `href="${path}"`
/** Any link to a record, at whichever of its addresses. */
const anyLinkTo = (label) => new RegExp(`href="[^"]*/${records[label].segment}["/]`)

/** The header, footer, `<title>`, site name and icon of an owner's site, on pages under its own header. */
const brand = (name) => ({
  within: { header: name, footer: name },
  has: [`<meta property="og:site_name" content="${name}"`, /<link rel="icon"[^>]*href="\/branding\/icon\.png\?v=[0-9a-f]{8}"/],
})
const branded = (name, page) => ({
  ...page,
  within: { ...brand(name).within, ...page.within },
  has: [...brand(name).has, ...(page.has ?? [])],
})

const gone = (...list) => list.map((path) => ({ path, status: 404 }))

/**
 * The Node build's own two addresses. `/health` reads nothing, which `quiet` checks: the network
 * must have had no request, from it or from the server's own `/health` as it started. A `titles`
 * site reads its titles as it starts, so it can't be asked. `robots.txt` is the one public file.
 * For an image, `built` is what its labels say, which `/health` must say too.
 */
async function checkNodeFiles(baseUrl, stub, quiet, built) {
  const failures = []
  const health = await get(baseUrl, '/health')
  if (health.response.status !== 200) failures.push(`/health: answered ${health.response.status}`)
  else {
    const cache = health.response.headers.get('cache-control')
    if (cache !== 'no-store') failures.push(`/health: Cache-Control is ${cache}, expected no-store`)
    const { version, commit } = JSON.parse(health.body)
    if (!version || !commit) failures.push(`/health: answered ${health.body}`)
    else if (built && (version !== built.version || commit !== built.commit)) {
      failures.push(`/health: answered ${health.body}, but the image's labels say ${JSON.stringify(built)}`)
    }
  }
  if (quiet && stub.requests.length) failures.push(`/health: the server read ${stub.requests.join(', ')}`)
  const robots = await get(baseUrl, '/robots.txt')
  if (robots.response.status !== 200 || robots.body !== 'User-agent: *\nAllow: /\n') {
    failures.push(`/robots.txt: answered ${robots.response.status} ${JSON.stringify(robots.body.slice(0, 100))}`)
  }
  return failures
}

/** permapress.xyz's files in `public`, which the Node build leaves out. */
const NOT_IN_NODE_BUILD = gone('/favicon.ico', '/og.png', '/site.webmanifest', '/llms.txt', '/mark.png')

/** Every kind of address, on a site that lists title A. */
export function titlesPages(name, origin) {
  const own = (page) => branded(name, page)
  return [
    { path: '/', status: 302, location: paths.a },
    own({
      path: paths.a,
      within: { title: name },
      has: ['Alpha dispatch', 'Buried dispatch', linkTo(person('ada'))],
      origin,
      noindex: false,
      card: true,
    }),
    ...gone(paths.b, paths.t, paths.h),
    {
      path: paths.inA,
      has: ['Alpha dispatch, the body.', linkTo(person('ana')), `<meta property="og:site_name" content="${name}"`],
      origin,
      noindex: false,
    },
    ...gone(paths.inB, paths.inT, `${paths.a}${at('forged')}`, `${paths.a}${at('inB')}`),
    { path: paths.inA + earlier('inA'), has: ['Alpha dispatch'] },
    { path: `${paths.inA}${earlier('inA').replace(/-\d+$/, '-1')}`, status: 404 },
    ...gone(paths.inB + earlier('inB'), host('loose') + earlier('loose')),
    { path: host('inA'), status: 301, location: paths.inA },
    ...gone(host('inB'), host('loose'), host('inT'), host('forged')),
    own({
      path: person('ada'),
      within: { title: name },
      has: ['Alpha dispatch'],
      lacks: ['Beta dispatch', 'Loose leaf'],
      noindex: true,
      card: true,
    }),
    // Ana also wrote in B and in the stranger's title.
    { path: person('ana'), has: ['Alpha dispatch'], lacks: ['Beta dispatch', 'Stranger bulletin'], noindex: true },
    ...gone(person('bea'), person('sam'), person('fred'), `/identities/${records.bea.uid}`),
    own({
      path: portfolioAt('portfolio'),
      within: { title: name },
      // B isn't listed, so its pinned post links to B's own site (0361).
      has: [linkTo(paths.inA), 'Beta dispatch', linkTo(BETA_SITE + paths.inB), 'Buried dispatch', 'A note on the buried one'],
      lacks: [linkTo(paths.inB), linkTo(host('inB'))],
      noindex: false,
      card: true,
    }),
    ...gone(portfolioAt('strangerPortfolio')),
    { path: `/media/${tx('inA')}`, status: 302 },
    ...gone(
      `/og/0/publications/${records.b.segment}/0.png`,
      `/og/0/identities/${records.bea.segment}/0.png`,
      `/og/0/portfolios/${records.strangerPortfolio.segment}/0.png`,
    ),
    { path: live('inA'), has: [] },
    ...gone(live('inB'), live('forged')),
    ...gone('/network', '/read', '/posts', '/publications', '/identities', '/@ada', '/about', '/nothing/at/all'),
    own({ path: '/nothing', status: 404, has: ['Not found'], noindex: true }),
    { path: '/branding/icon.png' },
    { path: '/og/site.png' },
  ]
}

/** Beta's pages on a site that isn't its own and shows the network. */
const namesBetasSite = [
  { path: paths.b, canonical: BETA_SITE + paths.b },
  { path: paths.inB, canonical: BETA_SITE + paths.inB },
  { path: paths.inB + earlier('inB'), canonical: BETA_SITE + paths.inB },
]

const ICON = readFileSync(file('../apps/reader/branding-default/icon.png'))
export const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><rect width="40" height="10"/></svg>'

export const titlesEvery = {
  lacks: ['permapress.xyz', 'Forged bulletin'],
  strip: [CREDIT_LINK],
}

/** A network site with a post, a title and a person hidden. */
function networkPages() {
  const hidden = ['Buried dispatch', 'Hushed Herald', 'Hushed bulletin']
  const name = 'Net Mirror'
  const own = (page) => branded(name, page)
  return [
    own({ path: '/', has: ['Stranger Times'], lacks: [...hidden, 'Harriet Hidden'] }),
    { path: '/network', has: ['Stranger Times'], lacks: [...hidden, 'Harriet Hidden'] },
    { path: '/read', has: ['Stranger Times'], lacks: [...hidden, 'Harriet Hidden'] },
    own({ path: '/posts', has: ['Harriet column', 'Filler 509'], lacks: hidden }),
    { path: '/publications', has: ['Stranger Times'], lacks: hidden },
    { path: '/identities', has: ['Fred Filler'], lacks: ['Harriet Hidden', ...hidden] },
    { path: paths.t, has: ['Harriet column', 'Stranger bulletin'] },
    ...namesBetasSite,
    { path: paths.a, has: ['Alpha dispatch'], lacks: hidden },
    // A person's page reads the newest 500 posts, where Fred's include one in the hidden title.
    { path: person('fred'), has: ['Filler 509'], lacks: hidden },
    { path: paths.byHidden, has: ['Harriet Hidden'], lacks: [anyLinkTo('hid')] },
    { path: portfolioAt('strangerPortfolio'), has: ['Elsewhere'] },
    { path: portfolioAt('portfolio'), has: ['Beta dispatch', linkTo(paths.inB)], lacks: ['Buried dispatch', 'A note on the buried one'] },
    ...gone(
      paths.buried,
      host('buried'),
      live('buried'),
      paths.h,
      paths.inH,
      host('inH'),
      person('hid'),
      `/identities/${records.hid.uid}`,
      `/og/0/publications/${records.h.segment}/0.png`,
      '/@ada',
    ),
  ]
}

const sites = [
  {
    name: 'titles, one ID',
    settings: {
      SITE_ADDRESS: 'words.example.org',
      SITE_SCOPE: 'titles',
      SITE_TITLES: uid('a'),
      SITE_NAME: 'Example Words',
    },
    branding: { 'icon.png': ICON, 'logo.svg': LOGO },
    every: titlesEvery,
    pages: [
      ...titlesPages('Example Words', 'https://words.example.org'),
      { path: paths.a, within: { header: '<img src="/branding/logo.svg?v=' } },
      { path: '/branding/logo.svg' },
    ],
    // First, while the process remembers nothing: a post's page must not read the title's posts.
    async before(baseUrl, stub) {
      const readsAll = () =>
        stub.requests.filter((request) => {
          if (!request.startsWith('itemSeeds ')) return false
          const { where } = JSON.parse(request.slice(request.indexOf(' ') + 1))
          return !!where.attester && where.schemaId?.equals === seedSchemaUid('bytes32 post')
        }).length
      const failures = await checkSite(baseUrl, { pages: [{ path: paths.inA }] })
      if (readsAll()) failures.push(`${paths.inA}: read the title's whole post list`)
      // A person's page does read it, so the test above can see such a read.
      failures.push(...(await checkSite(baseUrl, { pages: [{ path: person('ada') }] })))
      if (!readsAll()) failures.push(`${person('ada')}: no read of the titles' posts was seen`)
      return failures
    },
  },
  {
    // Beta's own address, which doesn't list Beta: a clip mustn't link to a 404 here (0361).
    name: "titles, at an unlisted title's address",
    settings: { SITE_ADDRESS: new URL(BETA_SITE).host, SITE_SCOPE: 'titles', SITE_TITLES: uid('a') },
    pages: [
      ...gone(paths.inB),
      { path: portfolioAt('portfolio'), has: ['Beta dispatch', linkTo(paths.inA)], lacks: [anyLinkTo('inB')] },
    ],
  },
  {
    name: 'titles, credit off',
    settings: {
      SITE_ADDRESS: 'words.example.org',
      SITE_SCOPE: 'titles',
      SITE_TITLES: uid('a'),
      SITE_NAME: 'Example Words',
      SITE_CREDIT: 'off',
    },
    every: { lacks: ['permapress.xyz', 'PermaPress', 'Forged bulletin'], strip: [CLIP_SOURCE] },
    pages: [
      ...titlesPages('Example Words', 'https://words.example.org'),
      { path: portfolioAt('portfolio'), has: [CLIP_SOURCE] },
    ],
  },
  {
    name: 'titles, two IDs',
    settings: {
      SITE_ADDRESS: 'shelf.example.net',
      SITE_SCOPE: 'titles',
      SITE_TITLES: `${uid('b')},${uid('a')}`,
      SITE_NAME: 'Other Shelf',
      SITE_HIDDEN: uid('buried'),
    },
    every: { lacks: ['Example Words', 'words.example.org', 'permapress.xyz', 'Forged bulletin'], strip: [CREDIT_LINK] },
    pages: [
      // The order of SITE_TITLES, which is neither age nor name.
      branded('Other Shelf', {
        path: '/',
        within: { title: 'Other Shelf', header: '>Other Shelf<' },
        order: [linkTo(paths.b), linkTo(paths.a)],
        lacks: ['Stranger Times'],
        noindex: false,
      }),
      { path: paths.a, has: ['Alpha dispatch'], lacks: ['Buried dispatch'], origin: 'https://shelf.example.net' },
      { path: paths.inB, has: ['Beta dispatch, the body.'], origin: 'https://shelf.example.net' },
      { path: person('bea'), has: ['Beta dispatch'], lacks: ['Loose leaf'] },
      { path: portfolioAt('portfolio'), has: [linkTo(paths.inB)], lacks: ['Buried dispatch', 'A note on the buried one'] },
      ...gone(paths.buried, host('buried'), paths.t, portfolioAt('strangerPortfolio')),
    ],
  },
  {
    name: 'network',
    settings: {
      SITE_ADDRESS: 'net.example.org',
      SITE_SCOPE: 'network',
      SITE_NAME: 'Net Mirror',
      SITE_HIDDEN: [uid('buried'), uid('h'), uid('hid')].join(','),
    },
    every: { noindex: true, lacks: ['permapress.xyz'], strip: [CREDIT_LINK] },
    pages: networkPages(),
    async after(_baseUrl, stub) {
      return stub.requests.some((request) => request.includes('/api/handles/'))
        ? ['/@ada: asked permapress-api for the handle']
        : []
    },
  },
  {
    name: 'network, indexed',
    settings: { SITE_ADDRESS: 'net.example.org', SITE_SCOPE: 'network', SITE_INDEX: 'on' },
    pages: [
      { path: paths.inA, noindex: false, origin: 'https://net.example.org' },
      { path: host('loose'), noindex: false },
    ],
  },
  {
    name: 'network, one title indexed',
    settings: { SITE_ADDRESS: 'net.example.org', SITE_SCOPE: 'network', SITE_INDEX: uid('a') },
    pages: [
      ...[paths.a, paths.inA, paths.inA + earlier('inA')].map((path) => ({
        path,
        noindex: false,
        origin: 'https://net.example.org',
      })),
      // Stranger Times says this site is its own, which changes nothing (0362).
      ...[paths.b, paths.inB, paths.t, paths.inT, paths.inT + earlier('inT'), host('loose')].map((path) => ({
        path,
        noindex: true,
      })),
      ...['/', '/posts', person('ada'), portfolioAt('portfolio')].map((path) => ({ path, noindex: true })),
      { path: '/nothing', status: 404, noindex: true },
    ],
  },
  {
    name: 'titles, a titles read that fails',
    settings: { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: `${uid('a')},${uid('b')}` },
    fail: (root, variables) =>
      root === 'itemSeeds' && !!variables.where?.id?.in?.some((id) => id === uid('a') || id === uid('b')),
    // Each shape of address: Astro answers an error with whatever route matches `/500`, so
    // without a page there a failed read was some other route's 404, kept by the CDN.
    pages: ['/', paths.a, paths.inA, host('inA'), person('ada'), portfolioAt('portfolio')].map((path) => ({
      path,
      status: 'error',
      cache: 'no-store',
    })),
  },
  {
    name: 'network, reads that fail',
    settings: { SITE_ADDRESS: 'net.example.org', SITE_SCOPE: 'network' },
    fail: () => true,
    // A page that starts its answer before its reads has sent a 200 by the time they fail.
    pages: ['/', '/network', '/read', '/posts', '/publications', '/identities', paths.a].map((path) => ({
      path,
      status: 'error',
      cache: 'no-store',
    })),
  },
]

/**
 * permapress.xyz: an address that exists for every route in `ROUTES`, so a key that no longer
 * matches its page's `routePattern` shows as the middleware's 404. `/404` is a 404 by nature, and
 * the two it has no files for are read on an owner's site above.
 */
const OWNERS_ONLY = { '/branding/[file]': '/branding/icon.png', '/og/site.png': '/og/site.png' }
/** `checkNodeFiles` reads these, and the Vercel build has no page for them. */
const NODE_ONLY = { '/health': '/health' }
const PERMAPRESS_ROUTES = {
  '/': '/',
  '/404': '/404',
  '/500': '/500',
  '/network': '/network',
  '/read': '/read',
  '/posts': '/posts',
  '/publications': '/publications',
  '/identities': '/identities',
  '/@[handle]': '/@ada',
  '/[pub]': paths.a,
  '/[pub]/[post]': paths.inA,
  '/[pub]/[post]/v/[version]/[...view]': paths.inA + earlier('inA'),
  '/posts/[post]': host('loose'),
  '/posts/[post]/v/[version]/[...view]': host('loose') + earlier('loose'),
  '/posts/live': live('inA'),
  '/identities/[id]': person('ada'),
  '/portfolios/[id]': portfolioAt('portfolio'),
  // The share image of the title's own page, below.
  '/og/[theme]/[kind]/[segment]/[version].png': null,
  '/media/[tx]': `/media/${tx('inA')}`,
}

sites.push({
  name: 'permapress.xyz',
  settings: { SITE_PERMAPRESS: 'on' },
  every: { noindex: false },
  pages: [
    ...Object.entries(PERMAPRESS_ROUTES)
      .filter(([, path]) => path)
      .map(([pattern, path]) => ({
        path,
        status: { '/404': 404, '/500': 500, '/media/[tx]': 302 }[pattern] ?? 200,
        // Its 404 lets itself be indexed, as before.
        has: pattern === '/404' ? ['Not found'] : [],
      })),
    { path: paths.a, origin: 'https://permapress.xyz', card: true },
    ...namesBetasSite,
    // The Node build's alone.
    { path: '/health', status: 404 },
    { path: '/network', has: ['Apply for the beta', linkTo('/publications'), linkTo('/posts'), linkTo('/identities')] },
  ],
})

// ---------------------------------------------------------------------------------------------
// What only a server its owner runs does. `branding` is the files in the folder `SITE_BRANDING_DIR`
// names, each its content or `[content, mode]`; null names a folder that isn't there.

const ownServerSites = [
  ...[
    ['an empty branding folder', {}],
    ['no branding folder', null],
  ].map(([name, branding]) => ({
    name,
    settings: { SITE_ADDRESS: 'net.example.org', SITE_SCOPE: 'network' },
    branding,
    pages: [{ path: '/' }, { path: '/branding/icon.png' }, { path: '/branding/logo.svg', status: 404 }],
  })),
  {
    // A page cache can only replace what it kept at an old address with a redirect it may keep.
    name: 'titles, a redirect with a header',
    settings: { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: uid('a') },
    pages: [{ path: host('inA'), status: 301, location: paths.inA, cache: 'public, max-age=0, s-maxage=15' }],
  },
  {
    name: 'titles, an indexer that refuses connections',
    // Nothing listens on port 1.
    settings: {
      SITE_ADDRESS: 'words.example.org',
      SITE_SCOPE: 'titles',
      SITE_TITLES: uid('a'),
      PUBLIC_CHAIN_EAS_GRAPHQL_URL: 'http://127.0.0.1:1/graphql',
    },
    pages: [{ path: '/health' }],
    // The read at the start isn't awaited, so its line can follow `Serving`.
    async after(_baseUrl, _stub, reader) {
      const until = Date.now() + REQUEST_MS
      while (!reader.errors().includes("Couldn't check SITE_TITLES")) {
        if (Date.now() > until) {
          return [`the log doesn't say it couldn't check SITE_TITLES:\n${reader.errors().slice(0, 600)}`]
        }
        await new Promise((done) => setTimeout(done, 100))
      }
      return []
    },
  },
]

/** The routes `siteScope.ts` lists, each of which needs an address above. */
function uncovered() {
  const source = readFileSync(file('../apps/reader/src/lib/siteScope.ts'), 'utf8')
  const table = /export const ROUTES[^{]*\{([\s\S]*?)\n\}/.exec(source)?.[1] ?? ''
  const patterns = [...table.matchAll(/^\s*'([^']+)':/gm)].map((match) => match[1])
  if (!patterns.length) return ['No ROUTES table found in siteScope.ts.']
  return patterns
    .filter((pattern) => ![PERMAPRESS_ROUTES, OWNERS_ONLY, NODE_ONLY].some((list) => Object.hasOwn(list, pattern)))
    .map((pattern) => `ROUTES has ${pattern}, which this check has no address for.`)
}

/** Makes the folder `branding` describes and returns its path. Null makes none. */
function brandingFolder(scratch, branding) {
  const dir = join(mkdtempSync(join(scratch, 'branding-')), 'branding')
  if (!branding) return dir
  mkdirSync(dir)
  // Readable by a container's user, whatever the umask here.
  chmodSync(dir, 0o755)
  for (const [name, given] of Object.entries(branding)) {
    const [content, mode = 0o644] = Array.isArray(given) ? given : [given]
    writeFileSync(join(dir, name), content)
    chmodSync(join(dir, name), mode)
  }
  return dir
}

/** A connection with half a request on it, left open. */
async function holdConnection(baseUrl) {
  const socket = connect(Number(new URL(baseUrl).port), '127.0.0.1')
  socket.on('error', () => {})
  await new Promise((done) => socket.once('connect', done))
  socket.write('GET / HTTP/1.1\r\n')
  return socket
}

/** A container reaches the stub by another address than loopback. */
const stubHost = (target) => (target.kind === 'image' ? '0.0.0.0' : undefined)

async function runSite(target, site, scratch) {
  const stub = await startStubNetwork({
    seeds,
    bodies,
    handles: { ada: { seedUid: uid('ada'), schema: 'identity' } },
    host: stubHost(target),
  })
  stub.fail = site.fail ?? null
  const settings = { ...site.settings }
  if (site.branding !== undefined) settings.SITE_BRANDING_DIR = brandingFolder(scratch, site.branding)
  const reader = await startReader(target, settings, stub, mkdtempSync(join(scratch, 'cache-')), site.branding)
  const failures = []
  let held
  try {
    if (!reader.baseUrl) return [`didn't start:\n${reader.errors()}`]
    const own = target.checksAtStart
    const quiet = settings.SITE_SCOPE !== 'titles'
    if (own) failures.push(...(await checkNodeFiles(reader.baseUrl, stub, quiet, target.built)))
    failures.push(...((await site.before?.(reader.baseUrl, stub)) ?? []))
    failures.push(...(await checkSite(reader.baseUrl, site)))
    // Those addresses fall to `/[pub]`, which reads, so a site whose reads fail has no 404 for them.
    const reads = !site.fail && !settings.PUBLIC_CHAIN_EAS_GRAPHQL_URL
    if (own && reads) failures.push(...(await checkSite(reader.baseUrl, { pages: NOT_IN_NODE_BUILD })))
    failures.push(...((await site.after?.(reader.baseUrl, stub, reader)) ?? []))
    if (own) held = await holdConnection(reader.baseUrl)
  } finally {
    await reader.stop()
    held?.destroy()
    await stub.close()
  }
  if (held && reader.exitCode() !== 0) failures.push(`SIGTERM with a connection open: exit code ${reader.exitCode()}`)
  failures.push(...stub.errors.map((error) => `the stub: ${error}`))
  failures.push(...(reader.errors().match(/Blocked network request to \S+/g) ?? []))
  if (failures.length && process.env.CHECK_VERBOSE) console.error(reader.errors())
  return [...new Set(failures)]
}

// ---------------------------------------------------------------------------------------------
// Settings that stop the start, with what stderr says (a string it has, or a pattern), and for some
// the branding folder's files. Those in `badSettings` stop both builds.

const ONE = uid('a')
const titles = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: ONE }
const network = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network' }
const badSettings = [
  [{ SITE_SCOPE: 'network' }, 'SITE_ADDRESS is not set'],
  [{ ...network, SITE_ADDRESS: 'https://words.example.org' }, 'with no https://, port or path'],
  [{ ...network, SITE_SCOPE: 'all' }, 'SITE_SCOPE is "all". Write network'],
  [{ ...titles, SITE_TITLES: '6d3f9a21' }, 'SITE_TITLES has "6d3f9a21", which is not a full record ID'],
  [{ ...network, SITE_HIDDEN: '0x6d3f9a21' }, 'SITE_HIDDEN has "0x6d3f9a21"'],
  [{ ...titles, SITE_TITLES: '' }, 'SITE_TITLES is not set'],
  [{ ...titles, SITE_HIDDEN: ONE }, `${ONE} is in both SITE_TITLES and SITE_HIDDEN`],
  [{ ...network, SITE_TITLES: ONE }, 'SITE_TITLES is only for SITE_SCOPE=titles'],
  [{ ...titles, SITE_INDEX: 'on' }, 'SITE_INDEX is only for SITE_SCOPE=network'],
  [{ ...network, SITE_INDEX: 'yes' }, 'SITE_INDEX is "yes". Write on, off, or the full record IDs'],
  [{ ...network, SITE_INDEX: ONE, SITE_HIDDEN: ONE }, `${ONE} is in both SITE_INDEX and SITE_HIDDEN`],
  [{ ...network, SITE_CREDIT: 'no' }, 'SITE_CREDIT is "no". Write on or off'],
]

/** For the Vercel build alone: its own server refuses `SITE_PERMAPRESS` whatever it says. */
const vercelBadSettings = [
  [{ SITE_PERMAPRESS: 'on', SITE_NAME: 'Mine' }, "SITE_NAME can't be set with SITE_PERMAPRESS=on"],
  [{ SITE_PERMAPRESS: 'yes' }, 'SITE_PERMAPRESS is "yes". Write on or off'],
]

const ownServerBadSettings = [
  // A missing SITE_SCOPE is one only here: the built function then takes the build's settings.
  [{ SITE_ADDRESS: 'words.example.org' }, 'SITE_SCOPE is not set'],
  [{ ...network, SITE_HIDEN: ONE }, 'SITE_HIDEN is not a setting'],
  [{ ...network, SITE_PERMAPRESS: 'on' }, 'SITE_PERMAPRESS is for permapress.xyz itself. Remove it.'],
  [network, /\/icon\.png is not a PNG/, { 'icon.png': 'not a PNG' }],
  // Root reads it all the same, so the server must not run as root.
  [network, /permission denied, open '[^']*\/logo\.svg'/, { 'logo.svg': [LOGO, 0o000] }],
]

async function runBadSettings(target, [given, sentence, branding], scratch) {
  const stub = await startStubNetwork({ seeds: [], host: stubHost(target) })
  const settings = { ...given }
  if (branding) settings.SITE_BRANDING_DIR = brandingFolder(scratch, branding)
  const reader = await startReader(target, settings, stub, mkdtempSync(join(scratch, 'cache-')), branding)
  try {
    const failures = []
    if (target.checksAtStart) {
      if (reader.exitCode() !== 1) failures.push(`exit code ${reader.exitCode()}, expected 1`)
      // Branding files are read by the first request, which is the server's own. Settings are
      // checked before it listens.
      if (!branding && reader.output().includes('Server listening')) failures.push('listened')
    } else {
      // The settings are read as the first page's middleware loads.
      const status = reader.baseUrl ? (await get(reader.baseUrl, '/')).response.status : null
      if (status !== null && status < 500) failures.push(`answered ${status}`)
    }
    const errors = reader.errors()
    const said = sentence instanceof RegExp ? sentence.test(errors) : errors.includes(sentence)
    if (!said) failures.push(`stderr lacks "${sentence}":\n${errors.slice(0, 600)}`)
    return failures
  } finally {
    await reader.stop()
    await stub.close()
  }
}

async function main() {
  const target = findTarget(process.argv.slice(2))
  const own = target.checksAtStart
  const ran = own ? [...sites.filter((site) => !site.settings.SITE_PERMAPRESS), ...ownServerSites] : sites
  const bad = [...badSettings, ...(own ? ownServerBadSettings : vercelBadSettings)]
  const scratch = mkdtempSync(join(tmpdir(), 'check-reader-scope-'))
  const cleanUp = () => {
    stopAll()
    rmSync(scratch, { recursive: true, force: true })
  }
  process.on('exit', cleanUp)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1))
  if (target.kind === 'image') Object.assign(target, { scratch, guard: guardFolder(scratch) })

  const started = Date.now()
  const jobs = [
    ...ran.map((site) => ({ name: site.name, run: () => runSite(target, site, scratch) })),
    ...bad.map((entry) => ({ name: `bad settings: ${entry[1]}`, run: () => runBadSettings(target, entry, scratch) })),
  ]
  const failed = uncovered().map((why) => `permapress.xyz: ${why}`)
  const next = jobs.values()
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (const job of next) {
        const failures = await job.run().catch((error) => [error.stack])
        failed.push(...failures.map((why) => `${job.name}: ${why}`))
      }
    }),
  )

  const seconds = Math.round((Date.now() - started) / 1000)
  if (failed.length) {
    for (const why of failed) console.error(`✗ ${why}`)
    console.error(`\n${failed.length} failure(s) in ${seconds} s.`)
    process.exit(1)
  }
  console.log(
    `✓ ${ran.length} sites show what their settings say and ${bad.length} bad settings stop the start (${seconds} s)`,
  )
}

if (process.argv[1] === import.meta.filename) await main()
