#!/usr/bin/env bun
/**
 * Local multi-host web + site orchestrator.
 *
 * - Ensures /etc/hosts has local.permapress.xyz, app.local.permapress.xyz
 * - Ensures local TLS certs via mkcert (secure context for SubtleCrypto / COOP)
 * - Spawns Astro (site) and Vite (app) on internal ports
 * - Host-routes a public HTTPS proxy so both share one port (VITE_PORT / PORT / 5173)
 * - Billing is same-origin on the app host: Vite proxies `/api/auth` + `/api/billing`
 *   to Django (`PERMAPRESS_API_ORIGIN`, default http://api.local.permapress.xyz)
 *
 *   bun run dev:web           → site + app
 *   bun run dev:web:billing   → also stripe listen → Django webhooks
 *   bun run dev:web:twin:api  → twin chain, with billing + Feeds on against local Django
 *
 * The app's public host (0182) is this site unless `VITE_PUBLIC_HOST` is set, so the editors'
 * page addresses open the local render. On the twin the site reads the twin's chain too.
 *
 *   https://local.permapress.xyz:<port>         → Astro site
 *   https://app.local.permapress.xyz:<port>     → Vite SPA (+ billing proxy)
 */

import { spawn, spawnSync } from 'node:child_process'
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultTwinJsonPath, isTwinRequested, readTwinJson, twinEnv } from '../packages/vite-config/src/twin.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(__dirname, '..')

const SITE_HOST = 'local.permapress.xyz'
const APP_HOST = 'app.local.permapress.xyz'
const REQUIRED_HOSTS = [SITE_HOST, APP_HOST]
const SSL_DIR = path.join(workspaceRoot, '.local-ssl')
const SSL_CERT = path.join(SSL_DIR, 'cert.pem')
const SSL_KEY = path.join(SSL_DIR, 'key.pem')

const SITE_INTERNAL_PORT = 4321
const STRIPE_LISTEN_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.updated',
  'customer.subscription.deleted',
].join(',')

const withBilling = process.argv.includes('--billing')

function loadEnvFile(envPath) {
  if (!existsSync(envPath)) return {}
  const out = {}
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

function loadRootEnv() {
  return loadEnvFile(path.join(workspaceRoot, '.env'))
}

/**
 * The site's `PUBLIC_CHAIN*` for the twin: the same overrides the app's twin plugin sets as
 * `VITE_CHAIN*`. Empty unless `CHAIN=twin`.
 */
function siteTwinEnv(rootEnv) {
  const env = { ...rootEnv, ...process.env }
  if (!isTwinRequested(env)) return {}
  const file = env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(workspaceRoot)
  return Object.fromEntries(
    Object.entries(twinEnv(readTwinJson(file)))
      .filter(([key]) => key.startsWith('VITE_CHAIN'))
      .map(([key, value]) => [key.replace(/^VITE_/, 'PUBLIC_'), value]),
  )
}

function parsePort(value, fallback) {
  const n = parseInt(String(value ?? ''), 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function hostsFileHas(domain) {
  try {
    const hosts = readFileSync('/etc/hosts', 'utf8')
    // Whole hostname only: local.permapress.xyz must not match inside app.local.permapress.xyz.
    return new RegExp(`^\\s*127\\.0\\.0\\.1(?:\\s+\\S+)*?\\s+${domain.replace(/\./g, '\\.')}(?=\\s|$)`, 'm').test(
      hosts,
    )
  } catch {
    return false
  }
}

async function ensureHosts() {
  const missing = REQUIRED_HOSTS.filter((d) => !hostsFileHas(d))
  if (missing.length === 0) {
    console.log(`[dev:web] Hosts OK: ${REQUIRED_HOSTS.join(', ')}`)
    return
  }

  if (process.env.PERMAPRESS_DEV_SKIP_HOSTS === '1') {
    console.warn(
      `[dev:web] Skipping hosts update (PERMAPRESS_DEV_SKIP_HOSTS=1); missing: ${missing.join(', ')}`,
    )
    return
  }

  const script = path.join(workspaceRoot, 'add_local_hosts.sh')
  console.log(
    `[dev:web] Missing hosts entries (${missing.join(', ')}). Running sudo ./add_local_hosts.sh …`,
  )
  await new Promise((resolve, reject) => {
    const child = spawn('sudo', [script], {
      cwd: workspaceRoot,
      stdio: 'inherit',
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`add_local_hosts.sh exited with code ${code ?? 'unknown'}`))
    })
  })

  const stillMissing = REQUIRED_HOSTS.filter((d) => !hostsFileHas(d))
  if (stillMissing.length > 0) {
    throw new Error(`Hosts still missing after add_local_hosts.sh: ${stillMissing.join(', ')}`)
  }
}

/** True when cert SANs include every required local hostname. */
function certCoversRequiredHosts(certPem) {
  const r = spawnSync('openssl', ['x509', '-noout', '-text'], {
    input: certPem,
    encoding: 'utf8',
  })
  if (r.status !== 0) return false
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`
  return REQUIRED_HOSTS.every((host) => new RegExp(`DNS:${host.replace(/\./g, '\\.')}(?=,|\\s|$)`).test(text))
}

function ensureLocalTlsCerts() {
  if (existsSync(SSL_CERT) && existsSync(SSL_KEY)) {
    const existing = readFileSync(SSL_CERT)
    if (certCoversRequiredHosts(existing)) {
      console.log(`[dev:web] TLS certs OK: ${SSL_DIR}`)
      return { cert: existing, key: readFileSync(SSL_KEY) }
    }
    console.warn(
      `[dev:web] TLS cert missing SAN(s) for ${REQUIRED_HOSTS.join(', ')}; regenerating (or: rm -rf .local-ssl)`,
    )
    rmSync(SSL_DIR, { recursive: true, force: true })
  }

  const mkcert = spawnSync('which', ['mkcert'], { encoding: 'utf8' })
  if (mkcert.status !== 0) {
    throw new Error(
      'mkcert is required for local HTTPS (SubtleCrypto / COOP). Install: https://github.com/FiloSottile/mkcert',
    )
  }

  mkdirSync(SSL_DIR, { recursive: true })
  console.log('[dev:web] Generating local TLS certs with mkcert…')
  // Install local CA if needed (no-op when already trusted).
  spawnSync('mkcert', ['-install'], { cwd: workspaceRoot, stdio: 'inherit' })
  const gen = spawnSync(
    'mkcert',
    ['-cert-file', SSL_CERT, '-key-file', SSL_KEY, ...REQUIRED_HOSTS],
    { cwd: workspaceRoot, stdio: 'inherit' },
  )
  if (gen.status !== 0 || !existsSync(SSL_CERT) || !existsSync(SSL_KEY)) {
    throw new Error('mkcert failed to create .local-ssl/cert.pem and key.pem')
  }
  return { cert: readFileSync(SSL_CERT), key: readFileSync(SSL_KEY) }
}

function portFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port, '127.0.0.1')
  })
}

async function findFreePort(start) {
  let port = start
  for (let i = 0; i < 40; i++) {
    if (await portFree(port)) return port
    port += 1
  }
  throw new Error(`No free port found starting at ${start}`)
}

function waitForHttp(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      let settled = false
      const retry = () => {
        if (settled) return
        settled = true
        if (Date.now() > deadline) {
          reject(new Error(`Timed out waiting for ${url}`))
          return
        }
        setTimeout(tryOnce, 200)
      }
      const req = http.get(url, (res) => {
        settled = true
        res.resume()
        resolve()
      })
      // Before binding, Vite probes its port with a bare net.Server on the wildcard address and
      // waits for close(). A poll that lands on the probe gets no response, and close() waits for
      // it to end, so an attempt that never times out deadlocks startup. Drop it and retry. Bun
      // emits no 'error' for a destroyed request, so retry from here rather than from that.
      req.setTimeout(3_000, () => {
        req.destroy()
        retry()
      })
      req.on('error', retry)
    }
    tryOnce()
  })
}

/**
 * @param {string} label
 * @param {string} command
 * @param {string[]} args
 * @param {import('node:child_process').SpawnOptions} [options]
 * @param {{ fatal?: boolean }} [ctl]
 */
function spawnLogged(label, command, args, options = {}, ctl = {}) {
  const fatal = ctl.fatal !== false
  const child = spawn(command, args, {
    ...options,
    stdio: ['inherit', 'pipe', 'pipe'],
  })
  const prefix = (chunk) => {
    const text = chunk.toString()
    for (const line of text.split(/\r?\n/)) {
      if (line.length === 0) continue
      console.log(`[${label}] ${line}`)
    }
  }
  child.stdout?.on('data', prefix)
  child.stderr?.on('data', prefix)
  child.on('exit', (code, signal) => {
    if (shuttingDown) return
    if (!fatal) {
      console.warn(`[dev:web] ${label} exited (code=${code}, signal=${signal}) — continuing`)
      return
    }
    console.error(`[dev:web] ${label} exited (code=${code}, signal=${signal})`)
    shutdown(code ?? 1)
  })
  return child
}

/**
 * Start `stripe listen` forwarding to Django webhooks.
 * Soft-fails when CLI is missing or secret never appears.
 *
 * @param {string} forwardTo
 * @returns {Promise<boolean>}
 */
function startStripeListen(forwardTo) {
  if (process.env.PERMAPRESS_DEV_SKIP_STRIPE === '1') {
    console.warn('[dev:web] Skipping stripe listen (PERMAPRESS_DEV_SKIP_STRIPE=1)')
    return Promise.resolve(false)
  }

  const which = spawnSync('which', ['stripe'], { encoding: 'utf8' })
  if (which.status !== 0) {
    console.warn(
      '[dev:web] stripe CLI not found — install https://stripe.com/docs/stripe-cli and run `stripe login`. Status pull still works without webhooks.',
    )
    return Promise.resolve(false)
  }

  console.log(`[dev:web] Starting stripe listen → ${forwardTo}`)

  return new Promise((resolve) => {
    const child = spawn(
      'stripe',
      ['listen', '--forward-to', forwardTo, '--events', STRIPE_LISTEN_EVENTS],
      { stdio: ['inherit', 'pipe', 'pipe'] },
    )
    children.push(child)

    let settled = false
    let buffer = ''

    const settle = (ok) => {
      if (settled) return
      settled = true
      resolve(ok)
    }

    const onChunk = (chunk) => {
      const text = chunk.toString()
      buffer += text
      for (const line of text.split(/\r?\n/)) {
        if (line.length === 0) continue
        console.log(`[stripe] ${line}`)
      }
      const match = buffer.match(/whsec_[A-Za-z0-9]+/)
      if (match) {
        console.log(
          `[dev:web] Captured stripe webhook signing secret ${match[0]} — set STRIPE_WEBHOOK_SECRET in permapress-api .envs (not auto-injected into Django).`,
        )
        settle(true)
      }
    }

    child.stdout?.on('data', onChunk)
    child.stderr?.on('data', onChunk)
    child.on('exit', (code, signal) => {
      if (shuttingDown) return
      if (!settled) {
        console.warn(
          `[dev:web] stripe listen exited before printing a signing secret (code=${code}, signal=${signal})`,
        )
      } else {
        console.warn(`[dev:web] stripe listen exited (code=${code}, signal=${signal})`)
      }
      settle(false)
    })
    child.on('error', (err) => {
      console.warn(`[dev:web] stripe listen failed to start: ${err.message}`)
      settle(false)
    })

    setTimeout(() => {
      if (settled) return
      console.warn(
        '[dev:web] Timed out waiting for stripe listen signing secret — stopping listen and continuing',
      )
      try {
        child.kill('SIGTERM')
      } catch {
        /* ignore */
      }
      settle(false)
    }, 45_000).unref()
  })
}

/** @type {import('node:child_process').ChildProcess[]} */
const children = []
let shuttingDown = false
/** @type {import('node:http').Server | null} */
let proxyServer = null

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.log('[dev:web] Shutting down…')
  for (const child of children) {
    try {
      child.kill('SIGTERM')
    } catch {
      /* ignore */
    }
  }
  if (proxyServer) {
    proxyServer.close()
    proxyServer = null
  }
  // Force-kill after a grace period
  setTimeout(() => {
    for (const child of children) {
      try {
        child.kill('SIGKILL')
      } catch {
        /* ignore */
      }
    }
    process.exit(exitCode)
  }, 1500).unref()
}

function stripPort(hostHeader) {
  if (!hostHeader) return ''
  // IPv6 [::1]:port — keep it simple for local hostnames
  const withoutPort = hostHeader.replace(/:\d+$/, '')
  return withoutPort.toLowerCase()
}

function createHostProxy(publicPort, sitePort, appPort, tls) {
  const siteTarget = { host: '127.0.0.1', port: sitePort }
  const appTarget = { host: '127.0.0.1', port: appPort }

  const pickTarget = (hostHeader) => {
    const host = stripPort(hostHeader)
    if (host === SITE_HOST) return siteTarget
    // App host, localhost, 127.0.0.1 → app
    return appTarget
  }

  const handleHttp = (req, res) => {
    const target = pickTarget(req.headers.host)
    const headers = { ...req.headers, host: `127.0.0.1:${target.port}` }
    const proxyReq = http.request(
      {
        hostname: target.host,
        port: target.port,
        path: req.url,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers)
        proxyRes.pipe(res)
      },
    )
    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain' })
        res.end(`Bad gateway: ${err.message}`)
      } else {
        res.destroy()
      }
    })
    req.pipe(proxyReq)
  }

  // Raw TCP upgrade proxy: Bun's http.ClientRequest emits 101 as 'response' (not
  // 'upgrade'), which previously destroyed the client socket and broke Vite HMR.
  const handleUpgrade = (req, clientSocket, head) => {
    const target = pickTarget(req.headers.host)

    const upstream = net.connect(target.port, target.host, () => {
      const hdrs = { ...req.headers, host: `127.0.0.1:${target.port}` }
      let raw = `${req.method ?? 'GET'} ${req.url} HTTP/1.1\r\n`
      for (const [k, v] of Object.entries(hdrs)) {
        if (v === undefined) continue
        if (Array.isArray(v)) {
          for (const item of v) raw += `${k}: ${item}\r\n`
        } else {
          raw += `${k}: ${v}\r\n`
        }
      }
      raw += '\r\n'
      upstream.write(raw)
      if (head?.length) upstream.write(head)


      upstream.pipe(clientSocket)
      clientSocket.pipe(upstream)
    })

    upstream.on('error', () => {
      clientSocket.destroy()
    })
    clientSocket.on('error', () => upstream.destroy())
  }

  const server = https.createServer(tls, handleHttp)
  server.on('upgrade', handleUpgrade)

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(publicPort, '0.0.0.0', () => {
      proxyServer = server
      resolve(server)
    })
  })
}

async function main() {
  const rootEnv = loadRootEnv()
  const publicPort = parsePort(process.env.VITE_PORT || process.env.PORT || rootEnv.VITE_PORT || rootEnv.PORT, 5173)
  const apiOrigin = (
    process.env.PERMAPRESS_API_ORIGIN ||
    rootEnv.PERMAPRESS_API_ORIGIN ||
    'http://api.local.permapress.xyz'
  )
    .trim()
    .replace(/\/$/, '')

  await ensureHosts()
  const tls = ensureLocalTlsCerts()

  // Stale Vite optimize-deps metadata causes 504 Outdated Optimize Dep for old ?v= hashes.
  for (const rel of ['packages/app/node_modules/.vite', 'node_modules/.vite']) {
    const dir = path.join(workspaceRoot, rel)
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true })
      console.log(`[dev:web] Cleared ${rel}`)
    }
  }

  if (!(await portFree(publicPort))) {
    throw new Error(
      `Public port ${publicPort} is already in use. Free it or set VITE_PORT to another value.`,
    )
  }

  const appInternalPort = await findFreePort(publicPort + 1)
  let siteInternalPort = SITE_INTERNAL_PORT
  if (!(await portFree(siteInternalPort))) {
    siteInternalPort = await findFreePort(SITE_INTERNAL_PORT + 1)
    console.warn(`[dev:web] Port ${SITE_INTERNAL_PORT} busy; Astro on ${siteInternalPort}`)
  }

  const publicSiteOrigin = `https://${SITE_HOST}:${publicPort}`
  const appPublicHost = process.env.VITE_PUBLIC_HOST || rootEnv.VITE_PUBLIC_HOST || publicSiteOrigin

  console.log(`[dev:web] Public HTTPS port ${publicPort}`)
  console.log(`[dev:web] Astro internal :${siteInternalPort}`)
  console.log(`[dev:web] Vite internal  :${appInternalPort}`)
  console.log(`[dev:web] Django API     ${apiOrigin} (Vite proxies /api/auth + /api/billing)`)
  console.log(`[dev:web] Page links   ${appPublicHost}`)

  const bunBin =
    typeof process.execPath === 'string' && process.execPath.includes('bun')
      ? process.execPath
      : 'bun'

  /** @type {boolean} */
  let stripeListenActive = false

  if (withBilling) {
    console.log('[dev:web] Billing mode — stripe listen → Django')
    stripeListenActive = await startStripeListen(`${apiOrigin}/api/webhooks/stripe`)
  }

  const siteChild = spawnLogged(
    'site',
    bunBin,
    ['--bun', 'run', 'astro', 'dev', '--host', '127.0.0.1', '--port', String(siteInternalPort)],
    {
      cwd: path.join(workspaceRoot, 'apps/reader'),
      env: {
        ...process.env,
        ...rootEnv,
        ...siteTwinEnv(rootEnv),
      },
    },
  )
  children.push(siteChild)

  const viteChild = spawnLogged(
    'app',
    bunBin,
    ['--bun', 'run', 'vite'],
    {
      cwd: path.join(workspaceRoot, 'apps/web'),
      env: {
        ...process.env,
        ...rootEnv,
        // Internal listen port (vite.config prefers PERMAPRESS_DEV_INTERNAL_PORT)
        VITE_PORT: String(appInternalPort),
        PORT: String(appInternalPort),
        PERMAPRESS_DEV_INTERNAL_PORT: String(appInternalPort),
        PERMAPRESS_DEV_PUBLIC_HOST: APP_HOST,
        PERMAPRESS_DEV_PUBLIC_PORT: String(publicPort),
        PERMAPRESS_DEV_PUBLIC_PROTOCOL: 'https',
        PERMAPRESS_API_ORIGIN: apiOrigin,
        VITE_PUBLIC_HOST: appPublicHost,
      },
    },
  )
  children.push(viteChild)

  await Promise.all([
    waitForHttp(`http://127.0.0.1:${siteInternalPort}/`),
    waitForHttp(`http://127.0.0.1:${appInternalPort}/`),
  ])

  await createHostProxy(publicPort, siteInternalPort, appInternalPort, tls)

  console.log('')
  console.log('[dev:web] Ready')
  console.log(`  Site     https://${SITE_HOST}:${publicPort}`)
  console.log(`  App      https://${APP_HOST}:${publicPort}`)
  console.log(`  Billing  same-origin /api/* → ${apiOrigin}`)
  if (withBilling) {
    console.log(
      `  Stripe   ${stripeListenActive ? 'listen active → Django webhooks' : 'listen skipped — status pull still works'}`,
    )
  }
  console.log('')
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

main().catch((err) => {
  console.error(`[dev:web] ${err instanceof Error ? err.message : err}`)
  shutdown(1)
})
