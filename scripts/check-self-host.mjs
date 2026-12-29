/**
 * Runs the folder an owner downloads (`deploy/self-host`) as its owner would, with Docker Compose,
 * and reads the site through Caddy. Each case is a copy of the folder with its `.env` filled in
 * from `.env.example`, in a project of its own on free ports. The Reader is kept off the network by
 * the tests' guard and reads the stub of `check-reader-scope.mjs`, whose pages these are.
 *
 *   bun run check:self-host <image:tag>
 *
 * With `--from`, it also starts an older release's folder and version of the image, then updates it
 * to this folder and `<image:tag>`, keeping its `.env` but for the version. Both images have to be
 * on this machine already.
 *
 *   bun run check:self-host <image:tag> --from <folder> <version>
 */
import { execFile, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request as httpsRequest } from 'node:https'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  bodies,
  checkSite,
  guardFolder,
  LOGO,
  paths,
  seeds,
  STUB_FROM_CONTAINER,
  titlesEvery,
  titlesPages,
  uid,
} from './check-reader-scope.mjs'
import { startStubNetwork } from './reader-stub-network.mjs'

// Generous: a container can be slow to start, or to answer, on a loaded machine.
const COMMAND_MS = 240_000
const REQUEST_MS = 60_000

const FOLDER = fileURLToPath(new URL('../deploy/self-host', import.meta.url))
/** What an owner downloads. */
const PACKAGE = ['compose.yml', '.env.example', 'Caddyfile', 'nginx.conf', 'branding']
const RUN = `self-host-check-${process.pid}-${Date.now().toString(36)}`

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function expect(ok, what) {
  if (!ok) throw new Error(what)
}

// ---------------------------------------------------------------------------------------------
// Docker

const projects = new Set()
const children = new Set()
/** Only what a shell needs to find Docker: Compose lets a shell's variables override `.env`'s. */
const shell = Object.fromEntries(
  ['PATH', 'HOME', 'DOCKER_HOST', 'DOCKER_CONFIG', 'DOCKER_CONTEXT']
    .filter((name) => process.env[name])
    .map((name) => [name, process.env[name]]),
)

function docker(args) {
  return new Promise((done) => {
    const child = execFile(
      'docker',
      args,
      { env: shell, timeout: COMMAND_MS, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        children.delete(child)
        done({ ok: !error, stdout: stdout.trim(), output: `${stdout}${stderr}` })
      },
    )
    children.add(child)
  })
}

async function must(args) {
  const run = await docker(args)
  expect(run.ok, `docker ${args.join(' ')} failed:\n${run.output.slice(-2000)}`)
  return run.stdout
}

/** By label, so it needs neither the folder nor a `.env` that Compose accepts. */
function removeAll() {
  for (const project of projects) {
    const made = ['--quiet', '--filter', `label=com.docker.compose.project=${project}`]
    for (const [list, remove] of [
      [['ps', '--all'], ['rm', '--force', '--volumes']],
      [['volume', 'ls'], ['volume', 'rm', '--force']],
      [['network', 'ls'], ['network', 'rm']],
    ]) {
      const found = spawnSync('docker', [...list, ...made], { encoding: 'utf8', timeout: COMMAND_MS })
      const ids = found.stdout?.split('\n').filter(Boolean) ?? []
      if (ids.length) spawnSync('docker', [...remove, ...ids], { timeout: COMMAND_MS })
    }
  }
}

/** An image's name, tag and the version its label says it was built as. */
async function image(reference) {
  const [, name, tag] = /^(.+):([^:/]+)$/.exec(reference ?? '') ?? []
  expect(name, `Name the image with its tag, not "${reference}".`)
  const version = await must([
    ...['image', 'inspect', '--format', '{{index .Config.Labels "org.opencontainers.image.version"}}'],
    reference,
  ])
  return { name, tag, version }
}

// ---------------------------------------------------------------------------------------------
// An owner's folder

/** `.env.example` filled in as it says to: a setting's line replaced, any other added. */
function envFile(example, settings) {
  let text = example
  for (const [name, value] of Object.entries(settings)) {
    const quoted = /[#$' ]/.test(value) ? `'${value.replaceAll("'", "\\'")}'` : value
    const line = `${name}=${quoted}`
    const listed = new RegExp(`^(?:# )?${name}=.*$`, 'm')
    text = listed.test(text) ? text.replace(listed, () => line) : `${text}${line}\n`
  }
  return text
}

function copyPackage(from, to) {
  for (const name of PACKAGE) cpSync(join(from, name), join(to, name), { recursive: true })
}

/**
 * A copy of the folder, with its `.env` and an override that points the Reader at the stub.
 * `ports` replaces the `https` proxy's, which are the machine's own 80 and 443.
 */
function owner(context, label, release, settings, { from = FOLDER, ports } = {}) {
  const project = `${RUN}-${label}`
  projects.add(project)
  context.own.push(project)
  const dir = mkdtempSync(join(context.scratch, `${label}-`))
  copyPackage(from, dir)
  const given = {
    READER_IMAGE: release.name,
    PERMAPRESS_VERSION: release.tag,
    COMPOSE_PROFILES: 'http',
    // A free port.
    HTTP_LISTEN: '127.0.0.1:',
    PUBLIC_CHAIN_EAS_GRAPHQL_URL: context.easUrl,
    SEED_GATEWAY_READ_URL: context.gatewayUrl,
    ...settings,
  }
  const override = [
    'services:',
    '  reader:',
    '    environment: { NODE_OPTIONS: --import /guard/test-network-guard.mjs }',
    `    extra_hosts: ['${STUB_FROM_CONTAINER}:host-gateway']`,
    `    volumes: ['${context.guard}:/guard:ro']`,
    ...(ports ? ['  https:', `    ports: !override ${JSON.stringify(ports)}`] : []),
  ]
  writeFileSync(join(dir, 'override.yml'), `${override.join('\n')}\n`)

  const files = ['-f', join(dir, 'compose.yml'), '-f', join(dir, 'override.yml')]
  const compose = (...args) => ['compose', '--project-name', project, ...files, ...args]
  const site = {
    dir,
    project,
    /** Rewrites `.env` with these changes. */
    set(changes) {
      Object.assign(given, changes)
      writeFileSync(join(dir, '.env'), envFile(readFileSync(join(dir, '.env.example'), 'utf8'), given))
    },
    edit(line, replacement) {
      const path = join(dir, '.env')
      writeFileSync(path, readFileSync(path, 'utf8').replace(line, () => replacement))
    },
    try: (...args) => docker(compose(...args)),
    run: (...args) => must(compose(...args)),
    up: (...services) => must(compose('up', '--detach', ...services)),
    /** Where a proxy's port is published. It moves when its container starts again. */
    async address(service = 'http', port = 80) {
      return `http://${await site.run('port', service, String(port))}`
    },
    id: (service) => site.run('ps', '--all', '--quiet', service),
  }
  site.set({})
  return site
}

// ---------------------------------------------------------------------------------------------
// Reading a site

/** The first answer that isn't a proxy's for what is still starting. */
async function answer(site, path) {
  const end = Date.now() + REQUEST_MS
  for (;;) {
    try {
      const url = new URL(path, await site.address())
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(REQUEST_MS) })
      const body = await response.text()
      if (![502, 503, 504].includes(response.status)) {
        return { status: response.status, headers: response.headers, body }
      }
      expect(Date.now() < end, `${path}: still ${response.status}`)
    } catch (error) {
      if (Date.now() >= end) throw error
    }
    await sleep(200)
  }
}

const unescape = (html) => html.replace(/&#x27;|&#39;/g, "'").replaceAll('&amp;', '&')
const header = (html) => unescape(/<header[\s>][\s\S]*?<\/header>/.exec(html)?.[0] ?? '')

async function headed(site, path, name) {
  const page = await answer(site, path)
  expect(page.status === 200, `${path} answered ${page.status}`)
  expect(header(page.body).includes(name), `the header of ${path} lacks ${name}`)
  return page
}

/** `https` on a port of this machine's, asked for `localhost`, whose certificate Caddy signs itself. */
function secure(port, path, headers = {}) {
  return new Promise((done, failed) => {
    const request = httpsRequest(
      {
        ...{ host: '127.0.0.1', port, path, servername: 'localhost' },
        headers: { Host: 'localhost', ...headers },
        // This one request. Nothing here trusts Caddy's authority.
        rejectUnauthorized: false,
        agent: false,
        signal: AbortSignal.timeout(REQUEST_MS),
      },
      (response) => {
        const issuer = response.socket.getPeerCertificate().issuer?.CN ?? ''
        const parts = []
        response.on('data', (chunk) => parts.push(chunk))
        response.on('error', failed)
        response.on('end', () =>
          done({ status: response.statusCode, headers: response.headers, issuer, body: Buffer.concat(parts) }),
        )
      },
    )
    request.on('error', failed)
    request.end()
  })
}

// ---------------------------------------------------------------------------------------------
// The cases. Each has a project of its own, so they run side by side.

const A = uid('a')
const titles = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: A }

const cases = {
  async 'a site, then a hidden post, then another site'(context) {
    const site = owner(context, 'titles', context.release, { ...titles, SITE_NAME: 'Example Words' })
    await site.up()
    await answer(site, '/health')
    const base = await site.address()
    const failures = await checkSite(base, {
      every: titlesEvery,
      pages: titlesPages('Example Words', 'https://words.example.org'),
    })
    expect(!failures.length, failures.join('\n'))
    await answer(site, paths.inA)
    const again = await answer(site, paths.inA)
    expect(again.headers.get('x-cache') === 'HIT', `a second request for a post: ${again.headers.get('x-cache')}`)

    site.set({ SITE_HIDDEN: uid('inA') })
    await site.up()
    const hidden = await answer(site, paths.inA)
    expect(hidden.status === 404, `the hidden post answered ${hidden.status}, ${hidden.headers.get('x-cache')}`)

    site.set({ SITE_ADDRESS: 'shelf.example.net', SITE_TITLES: uid('b'), SITE_NAME: "Bea's #1 Café", SITE_HIDDEN: '' })
    await site.up()
    const home = await answer(site, '/')
    expect(home.status === 302 && home.headers.get('location') === paths.b, `/ goes to ${home.headers.get('location')}`)
    const page = await headed(site, paths.b, "Bea's #1 Café")
    expect(page.body.includes('href="https://shelf.example.net/'), 'no link to the new address')
    for (const old of ['Example Words', 'words.example.org']) expect(!page.body.includes(old), `still says ${old}`)
    const gone = await answer(site, paths.a)
    expect(gone.status === 404, `the old title answered ${gone.status}`)
  },

  async 'containers started again'(context) {
    const site = owner(context, 'restarts', context.release, { ...titles, SITE_NAME: 'Cash $Money' })
    await site.up()
    await headed(site, paths.a, 'Cash $Money')
    const others = async () =>
      must(['inspect', '--format', '{{.Id}} {{.State.StartedAt}}', await site.id('pages'), await site.id('http')])
    const readerAddress = async () =>
      must(['inspect', '--format', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', await site.id('reader')])
    const before = await others()
    // A query of its own each time, so the page comes from the Reader.
    let asked = 0
    const fresh = () => headed(site, `${paths.a}?n=${++asked}`, 'Cash $Money')

    await site.run('restart', 'reader')
    await fresh()
    // Docker hands a freed address out again, so another container takes it first. The Reader comes
    // back at a new one, which nginx has to look up.
    const address = await readerAddress()
    await site.run('rm', '--stop', '--force', 'reader')
    const placeholder = `${site.project}-placeholder`
    await must([
      ...['run', '--detach', '--name', placeholder, '--network', `${site.project}_default`],
      ...['--label', `com.docker.compose.project=${site.project}`, '--entrypoint', 'sleep'],
      ...['caddy:2.11-alpine', '600'],
    ])
    await site.up('reader')
    expect((await readerAddress()) !== address, `the Reader came back at the same address, ${address}`)
    await fresh()
    expect((await others()) === before, 'pages or http was started again')
    await must(['rm', '--force', placeholder])

    // As after a reboot, when Docker starts them in any order.
    await site.run('stop')
    for (const service of ['http', 'pages', 'reader']) await must(['start', await site.id(service)])
    await fresh()

    const plain = await answer(site, paths.a)
    expect(!plain.body.includes('/branding/logo.svg'), 'a logo before there was one')
    writeFileSync(join(site.dir, 'branding', 'logo.svg'), LOGO, { mode: 0o644 })
    await site.run('restart')
    const branded = await answer(site, paths.a)
    const logo = /<img src="(\/branding\/logo\.svg\?v=[0-9a-f]+)"/.exec(header(branded.body))?.[1]
    expect(logo, 'the header lacks the new logo')
    const file = await answer(site, logo)
    expect(file.status === 200 && file.body === LOGO, `${logo} answered ${file.status}`)
  },

  async 'https'(context) {
    const site = owner(
      context,
      'https',
      context.release,
      { ...titles, SITE_ADDRESS: 'localhost', COMPOSE_PROFILES: 'https' },
      { ports: ['127.0.0.1::443', '127.0.0.1::80'] },
    )
    /** What Caddy makes of its file for a public name, with the `.env` it was given. */
    const config = () =>
      site.run(
        ...['exec', '-T', 'https', 'env', 'SITE=words.example.org'],
        ...['caddy', 'adapt', '--config', '/etc/caddy/Caddyfile'],
      )
    const port = async (inside) => Number((await site.address('https', inside)).split(':').at(-1))
    const get = async (path, headers) => {
      const end = Date.now() + REQUEST_MS
      for (;;) {
        try {
          const found = await secure(await port(443), path, headers)
          if (found.status !== 502) return found
          expect(Date.now() < end, `${path}: still 502`)
        } catch (error) {
          if (Date.now() >= end) throw error
        }
        await sleep(200)
      }
    }

    await site.up()
    const page = await get(paths.a, { 'Accept-Encoding': 'gzip' })
    expect(page.status === 200, `${paths.a} answered ${page.status}`)
    expect(page.issuer.startsWith('Caddy Local Authority'), `its certificate is from ${page.issuer}`)
    expect(page.headers['content-encoding'] === 'gzip', `compressed as ${page.headers['content-encoding']}`)
    for (const [path, status, location] of [
      ['/', 302, paths.a],
      [`/posts${paths.inA.slice(paths.inA.lastIndexOf('/'))}`, 301, paths.inA],
    ]) {
      const moved = await get(path)
      const found = moved.headers.location
      expect(moved.status === status && found === location, `${path}: ${moved.status} to ${found}`)
    }
    const plain = await fetch(await site.address('https', 80), {
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_MS),
    })
    expect(
      plain.status === 308 && plain.headers.get('location')?.startsWith('https://'),
      `over HTTP: ${plain.status} to ${plain.headers.get('location')}`,
    )

    expect(!(await config()).includes('"email"'), 'an email with CERT_EMAIL empty')
    site.set({ CERT_EMAIL: 'owner@example.com' })
    await site.up()
    expect((await config()).includes('"email":"owner@example.com"'), 'CERT_EMAIL is not in the config')
    expect((await get(paths.a)).status === 200, 'no page with CERT_EMAIL set')
  },

  async 'what stops the start'(context) {
    const site = owner(context, 'unset', context.release, { SITE_ADDRESS: 'words.example.org' })
    const scope = await site.try('up', '--detach')
    expect(!scope.ok, 'up succeeded with SITE_SCOPE empty')
    const log = await site.run('logs', 'reader')
    expect(log.includes('SITE_SCOPE is not set'), `the log lacks the sentence:\n${log.slice(0, 600)}`)
    await site.run('down')

    site.set({ SITE_SCOPE: 'network', COMPOSE_PROFILES: '' })
    const profile = await site.try('up', '--detach')
    expect(!profile.ok, 'up succeeded with COMPOSE_PROFILES empty')
    expect(profile.output.includes('Set COMPOSE_PROFILES to https or http in .env'), profile.output.slice(-600))

    // The ports of a folder as it is downloaded, which nothing here listens on.
    const published = async (profile) => {
      site.set({ COMPOSE_PROFILES: profile })
      site.edit(/^HTTP_LISTEN=.*$/m, '# HTTP_LISTEN=')
      // Without the override.
      const file = ['--project-name', site.project, '-f', join(site.dir, 'compose.yml')]
      const config = JSON.parse(await must(['compose', ...file, 'config', '--format', 'json']))
      return config.services[profile].ports.map((p) => `${p.host_ip ?? ''}:${p.published}:${p.target}/${p.protocol}`)
    }
    for (const [profile, ports] of [
      ['http', '127.0.0.1:8080:80/tcp'],
      ['https', ':80:80/tcp,:443:443/tcp,:443:443/udp'],
    ]) {
      const found = String(await published(profile))
      expect(found === ports, `the ${profile} profile publishes ${found}`)
    }
  },
}

/** An older release's folder, updated as an owner updates it: its files replaced, its version changed. */
async function update(context, from, old) {
  const site = owner(context, 'update', old, titles, { from })
  const health = async () => JSON.parse((await answer(site, '/health')).body).version
  const marks = [
    ['reader', '/cache/kept'],
    ['http', '/data/kept'],
  ]
  await site.up()
  const first = await health()
  expect(first === old.version, `/health says ${first} for ${old.tag}, built as ${old.version}`)
  for (const [service, path] of marks) await site.run('exec', '-T', service, 'touch', path)
  const proxy = await site.id('http')

  copyPackage(FOLDER, site.dir)
  site.edit(/^PERMAPRESS_VERSION=.*$/m, `PERMAPRESS_VERSION=${context.release.tag}`)
  await site.up()
  const then = await health()
  expect(then === context.release.version, `/health says ${then} after the update to ${context.release.tag}`)
  for (const [service, path] of marks) {
    const found = await site.try('exec', '-T', service, 'test', '-e', path)
    expect(found.ok, `the volume holding ${path} was not kept`)
  }
  // Or a newer folder's Caddyfile would not be read.
  expect((await site.id('http')) !== proxy, 'the proxy was not made again')
  return `, and updated from ${first} to ${then}`
}

/** The end of each container's log, read before the project is removed. */
async function printLogs(project) {
  const names = await must([
    ...['ps', '--all', '--filter', `label=com.docker.compose.project=${project}`, '--format', '{{.Names}}'],
  ])
  for (const name of names.split('\n').filter(Boolean)) {
    const { output } = await docker(['logs', '--tail', '30', name])
    console.error(`--- ${name}\n${output.trimEnd()}`)
  }
}

async function main() {
  const [reference, flag, from, version, ...more] = process.argv.slice(2)
  if (!reference || (flag && (flag !== '--from' || !version || !existsSync(from))) || more.length) {
    console.error('Usage: check-self-host.mjs <image:tag> [--from <folder> <version>]')
    process.exit(1)
  }
  const scratch = mkdtempSync(join(tmpdir(), 'check-self-host-'))
  process.on('exit', () => {
    removeAll()
    rmSync(scratch, { recursive: true, force: true })
  })
  let stopping = false
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, async () => {
      if (stopping) return
      stopping = true
      // A command still running could make more after the removal.
      const running = [...children].map((child) => new Promise((done) => child.on('close', done)))
      for (const child of children) child.kill('SIGTERM')
      await Promise.race([Promise.all(running), sleep(10_000)])
      process.exit(1)
    })
  }

  const release = await image(reference)
  const old = flag && (await image(`${release.name}:${version}`))
  const stub = await startStubNetwork({ seeds, bodies, host: '0.0.0.0' })
  const context = {
    scratch,
    release,
    guard: guardFolder(scratch),
    easUrl: stub.easUrl.replace('127.0.0.1', STUB_FROM_CONTAINER),
    gatewayUrl: stub.gatewayUrl.replace('127.0.0.1', STUB_FROM_CONTAINER),
  }
  const all = Object.entries(cases)
  if (old) all.push([`an update from ${old.tag}`, (own) => update(own, resolve(from), old)])

  const started = Date.now()
  const failed = []
  let updated = ''
  await Promise.all(
    all.map(async ([name, run]) => {
      const own = []
      try {
        // Only the update says anything.
        const said = await run({ ...context, own })
        if (said) updated = said
      } catch (error) {
        // Every command after a signal fails for that reason.
        if (stopping) return
        failed.push(`${name}: ${error.cause?.message ?? error.message}`)
        for (const project of own) await printLogs(project).catch((why) => console.error(why.message))
      }
    }),
  )
  for (const project of projects) {
    const ids = await must([
      ...['ps', '--all', '--quiet', '--filter', `label=com.docker.compose.project=${project}`],
      ...['--filter', 'label=com.docker.compose.service=reader'],
    ])
    for (const id of ids.split('\n').filter(Boolean)) {
      const { output } = await docker(['logs', id])
      failed.push(...(output.match(/Blocked network request to \S+/g) ?? []))
    }
  }
  failed.push(...stub.errors.map((error) => `the stub: ${error}`))
  await stub.close()
  if (stopping) return

  const seconds = Math.round((Date.now() - started) / 1000)
  if (failed.length) {
    for (const why of new Set(failed)) console.error(`✗ ${why}`)
    console.error(`\nfailed in ${seconds} s.`)
    process.exit(1)
  }
  console.log(`✓ the folder runs a site, over HTTP and HTTPS${updated} (${seconds} s)`)
}

await main()
