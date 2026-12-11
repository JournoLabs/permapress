/**
 * Loaded before every `test:*` script: blocks requests to any host that isn't loopback or listed in
 * scripts/test-network-allowlist.json. Covers fetch, XMLHttpRequest, WebSocket and EventSource, and
 * raw TCP through node:net (which node:http, node:tls and undici use).
 *
 *   tsx --import ./scripts/test-network-guard.mjs scripts/test-x.ts
 *   node --import ./scripts/test-network-guard.mjs scripts/test-x.mjs
 *   bun --preload ./scripts/test-network-guard.mjs scripts/test-x.ts
 *   bun test --preload ./scripts/test-network-guard.mjs path/to/x.test.ts
 *
 * scripts/test-network-guard-check.mjs fails when a `test:*` script runs without the guard. A test
 * that has to reach a real service is a `live:*` script instead; CI doesn't run those. Allowlist
 * entries are { "host": "api.example.com" or "*.example.com", "reason": "..." }.
 */
import { readFileSync } from 'node:fs'
import net from 'node:net'

const ALLOWLIST = new URL('./test-network-allowlist.json', import.meta.url)

const allowed = JSON.parse(readFileSync(ALLOWLIST, 'utf8')).hosts.map(({ host, reason }) => {
  if (!host || !reason) throw new Error(`${ALLOWLIST.pathname}: every entry needs a host and a reason`)
  return host.toLowerCase()
})

function isLoopback(host) {
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '::1' ||
    host === '0.0.0.0' ||
    /^127\.\d+\.\d+\.\d+$/.test(host)
  )
}

function isAllowed(host) {
  host = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (isLoopback(host)) return true
  return allowed.some((a) => (a.startsWith('*.') ? host.endsWith(a.slice(1)) : host === a))
}

// A test that catches the error still fails: the process exits non-zero, naming each host.
const blockedTargets = []
process.on('exit', () => {
  if (blockedTargets.length === 0) return
  console.error(`Test tried to reach the network: ${blockedTargets.join(', ')}`)
  process.exitCode = 1
})

// bun test doesn't run exit listeners, so fail the test itself. Outside bun test, afterEach throws.
if (process.versions.bun) {
  try {
    const { afterEach } = await import('bun:test')
    afterEach(() => {
      if (blockedTargets.length === 0) return
      const targets = blockedTargets.splice(0).join(', ')
      throw new Error(`Test tried to reach the network: ${targets}`)
    })
  } catch {}
}

function blocked(target) {
  blockedTargets.push(target)
  return new Error(
    `Blocked network request to ${target} in a test. Stub it, add the host to ` +
      `scripts/test-network-allowlist.json with a reason, or make the test a live:* script.`,
  )
}

/** Throws for a URL whose host isn't allowed. Relative URLs and data:, file:, blob: pass. */
function checkUrl(input) {
  const raw = typeof input === 'object' && input && 'url' in input ? input.url : String(input)
  let url
  try {
    url = new URL(raw)
  } catch {
    return
  }
  if (!/^(https?|wss?):$/.test(url.protocol)) return
  if (!isAllowed(url.hostname)) throw blocked(url.origin)
}

if (typeof globalThis.fetch === 'function') {
  globalThis.fetch = new Proxy(globalThis.fetch, {
    apply(target, self, args) {
      try {
        checkUrl(args[0])
      } catch (err) {
        return Promise.reject(err)
      }
      return Reflect.apply(target, self, args)
    },
  })
}

for (const name of ['WebSocket', 'EventSource']) {
  if (typeof globalThis[name] !== 'function') continue
  globalThis[name] = new Proxy(globalThis[name], {
    construct(target, args, newTarget) {
      checkUrl(args[0])
      return Reflect.construct(target, args, newTarget)
    },
  })
}

if (typeof globalThis.XMLHttpRequest === 'function') {
  const open = globalThis.XMLHttpRequest.prototype.open
  globalThis.XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    checkUrl(url)
    return open.call(this, method, url, ...rest)
  }
}

// net.connect() passes its normalized arguments as one array; socket.connect() takes them spread.
// A path (string, or options.path) is a local IPC socket.
const connect = net.Socket.prototype.connect
net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0]
  let host
  if (typeof first === 'object' && first) host = first.path ? null : (first.host ?? 'localhost')
  else if (typeof first === 'number') host = typeof args[1] === 'string' ? args[1] : 'localhost'
  if (host && !isAllowed(host)) {
    const port = typeof first === 'object' ? first.port : first
    throw blocked(`${host}:${port}`)
  }
  return connect.apply(this, args)
}
