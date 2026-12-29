/**
 * Runs `deploy/self-host/nginx.conf` in front of a small server named `reader`, and reads what
 * nginx keeps, for how long, and what it tells browsers. It needs Docker and no build:
 *   bun run check:page-cache
 *
 * The server knows no cases. Each address carries the answers it gives, in turn (`address`), and
 * each answer says which one it is, so "kept" means the same answer came back. Freshness is 2 s
 * here in place of the Reader's 60. A slow machine doesn't fail it: a case that has to ask again
 * within the 2 s starts over at a new address when it was late, and the rest wait for more than
 * 2 s, or for an answer.
 */
import { execFile, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const NGINX = 'nginxinc/nginx-unprivileged:1.30-alpine'
const NODE = 'node:22-slim'
// Generous: a container can be slow to start, or to answer, on a loaded machine.
const START_MS = 60_000
const REQUEST_MS = 30_000
const FRESH_MS = 2000
// nginx counts whole seconds, so what it keeps for 2 s can last almost 3.
const EXPIRED_MS = 3500

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// ---------------------------------------------------------------------------------------------
// The server. An answer is `{ status, cache, wait, timing, cut }`, all optional: its status, its
// Cache-Control, how long it takes, the size of its Server-Timing, and whether it breaks off.

/** The address that gives these answers in turn, then the last one again. */
const address = (name, answers, more = '') => `/${name}?answers=${encodeURIComponent(JSON.stringify(answers))}${more}`

function serve() {
  const asked = new Map()
  const server = createServer(async (request, response) => {
    const nth = (asked.get(request.url) ?? 0) + 1
    asked.set(request.url, nth)
    const answers = JSON.parse(new URL(request.url, 'http://reader').searchParams.get('answers') ?? '[{}]')
    const { status = 200, cache, wait = 0, timing = 0, cut } = answers[Math.min(nth, answers.length) - 1]
    await sleep(wait)
    const headers = { 'Content-Type': 'application/json' }
    if (cache) headers['Cache-Control'] = cache
    if (timing) headers['Server-Timing'] = `a;desc="${'x'.repeat(timing)}"`
    response.writeHead(status, headers)
    const body = JSON.stringify({ nth, method: request.method, encoding: request.headers['accept-encoding'] ?? '' })
    if (!cut) return response.end(body)
    // As Astro ends a page whose render fails partway.
    response.write(body.slice(0, body.length / 2), () => response.destroy())
  })
  server.listen(3000, '0.0.0.0')
}

// ---------------------------------------------------------------------------------------------
// Containers.

const RUN = `page-cache-check-${process.pid}-${Date.now().toString(36)}`
/** The containers this run has made, all named with `RUN`, on a network of that name. */
const containers = new Set()
let network = false

const cleanUp = () => {
  // Containers first: a network in use can't be removed.
  if (containers.size) spawnSync('docker', ['rm', '--force', ...containers], { timeout: START_MS })
  if (network) spawnSync('docker', ['network', 'rm', RUN], { timeout: START_MS })
}

const run = promisify(execFile)
const docker = async (...args) => (await run('docker', args, { timeout: START_MS })).stdout.trim()

/** Starts a container on the run's network, as locked down as the site's own, and returns its name. */
async function start(what, args) {
  const name = `${RUN}-${what}`
  containers.add(name)
  await docker(
    ...['run', '--detach', '--name', name, '--network', RUN],
    ...['--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'],
    ...args,
  )
  return name
}

const startServer = (what, alias) =>
  start(what, [
    ...['--network-alias', alias, '--user', '1000:1000'],
    ...['--mount', `type=bind,src=${import.meta.filename},dst=/check.mjs,readonly`],
    ...[NODE, 'node', '/check.mjs', '--serve'],
  ])

const addressOf = (name) =>
  docker('inspect', '--format', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', name)

// ---------------------------------------------------------------------------------------------
// Requests.

let baseUrl

/** An answer as a browser sees it. `nth` is which of the server's it is, null when it isn't one or is broken off. */
async function get(path, init) {
  const response = await fetch(baseUrl + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(REQUEST_MS),
    ...init,
    // Docker can drop an idle connection when another run's containers come and go.
    headers: { Connection: 'close', ...init?.headers },
  })
  const body = await response.json().catch(() => null)
  return {
    ...{ status: response.status, nth: body?.nth ?? null, body },
    ...{ cache: response.headers.get('x-cache'), browser: response.headers.get('cache-control') },
  }
}

const show = ({ status, nth, cache }) => `${status}, answer ${nth}, ${cache}`

function expect(ok, what, answer) {
  if (!ok) throw new Error(answer ? `${what}, got ${show(answer)}` : what)
}

/** Polls until `test` holds for an answer, with every answer on the way checked by `each`. */
async function until(path, what, test, each = () => {}) {
  const end = Date.now() + REQUEST_MS
  for (;;) {
    const answer = await get(path)
    if (test(answer)) return answer
    each(answer)
    expect(Date.now() < end, `waited ${REQUEST_MS / 1000} s for ${what}`, answer)
    await sleep(100)
  }
}

/** Asks an address twice, for its first answer both times, and returns that address. */
async function kept(name, answers, status = 200) {
  for (let attempt = 1; attempt <= 8; attempt++) {
    const path = address(name, answers, `&attempt=${attempt}`)
    const asked = Date.now()
    const first = await get(path)
    expect(first.nth === 1 && first.status === status && first.cache === 'MISS', 'expected a first answer', first)
    const second = await get(path)
    if (second.nth === 1 && second.cache !== 'STALE') {
      expect(second.status === status && second.cache === 'HIT', 'expected the kept answer', second)
      expect(second.browser === first.browser, `a kept answer's Cache-Control is ${second.browser}`)
      return path
    }
    expect(Date.now() - asked >= FRESH_MS, 'not kept', second)
  }
  throw new Error('too slow to ask twice within 2 s, 8 times over')
}

// ---------------------------------------------------------------------------------------------
// The cases. Each has addresses of its own, so they run side by side.

const LONG = { cache: 'public, s-maxage=60' }
const SHORT = { cache: 'public, s-maxage=2' }
const STALE = { cache: 'public, s-maxage=2, stale-while-revalidate=86400' }
const ERROR = { status: 500, cache: 'no-store' }
const CHECK_EVERY_TIME = 'public, max-age=0, must-revalidate'

/** Nothing is kept: the second request reaches the server. */
async function notKept(name, answer) {
  const path = address(name, [answer])
  for (const nth of [1, 2]) {
    const found = await get(path)
    expect(found.nth === nth, `expected answer ${nth}`, found)
  }
}

/** Once the 2 s are over, requests get a new answer, those that arrive during its render too. */
async function neverStale(name, status) {
  const path = await kept(name, [{ ...SHORT, status }, { ...SHORT, status, wait: 500 }], status)
  await sleep(EXPIRED_MS)
  for (const late of await Promise.all([get(path), sleep(200).then(() => get(path))])) {
    expect(late.nth > 1, 'expected a new answer', late)
  }
}

const cases = {
  'a page that may be served stale is, while one request refreshes it': async () => {
    const path = await kept('stale', [STALE])
    await sleep(EXPIRED_MS)
    const late = await get(path)
    expect(late.nth === 1 && late.cache === 'STALE', 'expected the old page', late)
    expect(late.browser === CHECK_EVERY_TIME, `the old page's Cache-Control is ${late.browser}`)
    await until(path, 'the new page', ({ nth }) => nth > 1)
  },
  'a page with no stale time is never served stale': () => neverStale('short', 200),
  'a 404 with no stale time is never served stale': () => neverStale('missing', 404),
  'an error is not kept': () => notKept('error', ERROR),
  'an answer with no Cache-Control is not kept': () => notKept('silent', {}),
  'an error replaces an expired page with no stale time': async () => {
    const path = await kept('short-then-error', [SHORT, ERROR])
    await sleep(EXPIRED_MS)
    for (const nth of [2, 3]) {
      const late = await get(path)
      expect(late.status === 500 && late.nth === nth, `expected the error, answer ${nth}`, late)
    }
  },
  'an old page outlasts errors and a broken page, as its header allows, until a good one': async () => {
    const path = await kept('stale-then-error', [STALE, ERROR, { ...STALE, cut: true }, ERROR, STALE])
    await sleep(EXPIRED_MS)
    await until(
      path,
      'the good page',
      ({ status, nth }) => status === 200 && nth > 4,
      (answer) => expect(answer.status === 200 && answer.nth === 1, 'expected the old page', answer),
    )
  },
  'a redirect replaces an old page': async () => {
    const path = await kept('stale-then-moved', [STALE, { status: 301, cache: 'public, max-age=0, s-maxage=15' }])
    await sleep(EXPIRED_MS)
    await until(path, 'the redirect', ({ status }) => status === 301)
  },
  'a page cut off halfway is not kept': async () => {
    const path = address('cut', [{ ...LONG, cut: true }, LONG])
    const broken = await get(path).catch(() => null)
    expect(!broken?.nth, 'expected a page cut off', broken)
    const whole = await get(path)
    expect(whole.nth === 2, 'expected the whole page', whole)
  },
  'five requests at once are one render': async () => {
    const path = address('together', [{ ...LONG, wait: 1500 }])
    for (const answer of await Promise.all(Array.from({ length: 5 }, () => get(path)))) {
      expect(answer.status === 200 && answer.nth === 1, 'expected the one render', answer)
    }
  },
  'two queries are two pages': async () => {
    const paths = [1, 2].map((a) => address('query', [LONG], `&a=${a}`))
    for (const path of paths) expect((await get(path)).cache === 'MISS', `${path} is another address's page`)
    for (const path of paths) expect((await get(path)).cache === 'HIT', `${path} was not kept`)
  },
  'what a request says changes nothing in the page kept': async () => {
    const path = address('visitors', [LONG])
    // A HEAD that kept its empty body would blank the page.
    await get(path, { method: 'HEAD' })
    const page = await get(path, { headers: { 'Accept-Encoding': 'gzip', 'Cache-Control': 'no-cache' } })
    expect(page.nth === 1 && page.cache === 'HIT', 'expected the page a HEAD fetched', page)
    expect(page.body.method === 'GET', `the server was asked with ${page.body.method}`)
    expect(page.body.encoding === '', `the server was asked for ${page.body.encoding}`)
    const posted = await get(path, { method: 'POST', body: 'a=1' })
    expect(posted.nth === 2 && posted.body.method === 'POST', 'expected a POST to reach the server', posted)
    const after = await get(path)
    expect(after.nth === 1, 'expected the page as it was', after)
  },
  'long headers and a long address fit': async () => {
    for (const path of [address('timing', [{ ...LONG, timing: 12 * 1024 }]), address('long', [LONG], `&q=${'q'.repeat(7000)}`)]) {
      for (const cache of ['MISS', 'HIT']) {
        const answer = await get(path)
        expect(answer.status === 200 && answer.cache === cache, `${path.slice(0, 20)}: expected a ${cache}`, answer)
      }
    }
  },
}

/** What the server says, and what a browser is told. */
const browserHeaders = [
  [STALE, CHECK_EVERY_TIME],
  [{ ...SHORT, status: 404 }, CHECK_EVERY_TIME],
  [{ status: 302, cache: 'public, max-age=3600, s-maxage=2, stale-while-revalidate=86400' }, 'public, max-age=3600'],
  [{ status: 301, cache: 'public, max-age=0, s-maxage=2' }, 'public, max-age=0'],
  [{ cache: 'public, max-age=31536000, immutable' }, 'public, max-age=31536000, immutable'],
  [ERROR, 'no-store'],
  [{ cache: 'private, no-store' }, 'private, no-store'],
  [{}, null],
]
for (const [answer, expected] of browserHeaders) {
  cases[`${answer.status ?? 200} with ${answer.cache ?? 'no Cache-Control'}, in a browser`] = async () => {
    const { browser } = await get(address('browser', [answer]))
    expect(browser === expected, `is told ${browser}, expected ${expected}`)
  }
}

/** The last case, alone: the server stops, and another takes its name at another address. */
async function serverStops(first) {
  const [short, stale] = await Promise.all([kept('stops-short', [SHORT]), kept('stops-stale', [STALE])])
  const old = await addressOf(first)
  await docker('kill', first)
  await sleep(EXPIRED_MS)

  async function answersSoon() {
    let ms
    // Three tries, for a machine that is slow once.
    for (let attempt = 1; attempt <= 3; attempt++) {
      const asked = Date.now()
      const answer = await get(short)
      ms = Date.now() - asked
      // 504 when the wait to connect runs out first.
      expect([502, 504].includes(answer.status), 'with the server stopped, expected 502 or 504', answer)
      if (ms < 5000) return
    }
    throw new Error(`with the server stopped, the answer took ${ms} ms`)
  }
  // Now nginx may still have the old address, and once it is forgotten the name has none.
  await answersSoon()
  await sleep(6000)
  await answersSoon()
  const page = await get(stale)
  expect(page.nth === 1, 'with the server stopped, expected the old page', page)

  // Takes the address the first one left, if Docker would hand it out again, and listens on nothing.
  await start('filler', [NODE, 'node', '-e', 'setInterval(() => {}, 60_000)'])
  const next = await startServer('server-2', 'reader')
  expect((await addressOf(next)) !== old, `the new server has the old one's address, ${old}`)
  // The new server counts from 1 again, so only the status tells.
  await until(short, 'the new server', ({ status }) => status === 200)
}

async function main() {
  process.on('exit', cleanUp)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1))

  const started = Date.now()
  network = true
  await docker('network', 'create', RUN)
  const server = await startServer('server-1', 'reader')
  const nginx = await start('nginx', [
    ...['--tmpfs', '/tmp', '--publish', '127.0.0.1::8080'],
    ...['--mount', `type=bind,src=${file('../deploy/self-host/nginx.conf')},dst=/etc/nginx/conf.d/default.conf,readonly`],
    NGINX,
  ])
  const failed = []
  const attempt = async (name, test) => {
    await test().catch((error) => failed.push(`${name}: ${error.cause?.message ?? error.message}`))
  }
  try {
    baseUrl = `http://127.0.0.1:${/:(\d+)$/m.exec(await docker('port', nginx, '8080/tcp'))[1]}`
    const end = Date.now() + START_MS
    while (!(await get('/').then(({ status }) => status === 200, () => false))) {
      if (Date.now() > end) throw new Error('no answer')
      await sleep(200)
    }
  } catch (error) {
    // nginx exits when it can't read its settings, and the port goes with it.
    const { stdout, stderr } = spawnSync('docker', ['logs', nginx], { encoding: 'utf8' })
    console.error(`✗ nginx didn't start: ${error.message}\n${stdout}${stderr}`)
    process.exit(1)
  }
  await Promise.all(Object.entries(cases).map(([name, test]) => attempt(name, test)))
  await attempt('the server stops', () => serverStops(server))

  const seconds = Math.round((Date.now() - started) / 1000)
  if (failed.length) {
    for (const why of failed) console.error(`✗ ${why}`)
    if (process.env.CHECK_VERBOSE) spawnSync('docker', ['logs', nginx], { stdio: 'inherit' })
    console.error(`\n${failed.length} failure(s) in ${seconds} s.`)
    process.exit(1)
  }
  console.log(`✓ nginx keeps pages as their headers say, in ${Object.keys(cases).length + 1} cases (${seconds} s)`)
}

if (process.argv[2] === '--serve') serve()
else await main()
