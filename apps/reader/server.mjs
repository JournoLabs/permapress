/**
 * Starts the Node build (`bun run build:reader:node`) on its owner's server: `node server.mjs`.
 * It checks the settings, serves, and stops if it can't answer. Reads `HOST`, `PORT`, `CACHE_DIR`
 * and `CACHE_TTL`, beside the site's settings.
 */
import { sweepCache } from './cache-sweep.mjs'
import { ownServerProblems, readSiteSettings } from './site-settings.mjs'

const HEALTH_MS = 30_000
const SWEEP_MS = 10 * 60 * 1000

let server
// Set before anything is awaited: Node ignores SIGTERM when it is process 1, as it is under Docker.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (!server) process.exit(0)
    // Closes every connection, so one held open doesn't delay the exit.
    void server.stop().finally(() => process.exit(0))
  })
}

/** Exits once the line is written. It never resolves. */
function fail(message) {
  return new Promise(() => process.stderr.write(`${message}\n`, () => process.exit(1)))
}

/** Where to ask a server listening on every address, or on one. */
function healthUrl({ address, port }) {
  const host = { '0.0.0.0': '127.0.0.1', '::': '::1' }[address] ?? address
  return `http://${host.includes(':') ? `[${host}]` : host}:${port}/health`
}

const problems = ownServerProblems(process.env)
if (problems.length) await fail(problems.join('\n'))

// The entry would otherwise start its own server as it is imported.
process.env.ASTRO_NODE_AUTOSTART = 'disabled'
process.env.READER_START_CHECK = 'on'
const { startServer } = await import('./dist/server/entry.mjs')

try {
  server = startServer().server
  // A port already in use rejects this too, and is reported below.
  server.closed().catch(() => {})
  await new Promise((resolve, reject) => {
    server.server.once('listening', resolve)
    server.server.once('error', reject)
  })
  // The first request loads the middleware, which reads the branding files.
  const health = await fetch(healthUrl(server.server.address()), { signal: AbortSignal.timeout(HEALTH_MS) }).catch(
    (error) => {
      throw new Error(`/health didn't answer: ${error.cause?.message ?? error.message}`)
    },
  )
  if (!health.ok) throw new Error(`/health answered ${health.status}. The error is above.`)
} catch (error) {
  await fail(`The Reader can't serve: ${error.message}`)
}

console.log(`Serving ${readSiteSettings(process.env).origin}`)

// Query's own defaults for both.
const cacheDir = process.env.CACHE_DIR || './cache'
const ttl = Number.parseInt(process.env.CACHE_TTL || '3600', 10)
const olderThan = 2 * (Number.isFinite(ttl) ? ttl : 3600) * 1000
setInterval(() => {
  sweepCache(cacheDir, olderThan).catch((error) => console.warn(`Couldn't clean ${cacheDir}: ${error.message}`))
}, SWEEP_MS).unref()
