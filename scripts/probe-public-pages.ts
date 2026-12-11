/**
 * Times the public web tier from outside, the way a reader's request sees it. No instrumentation
 * on the host: each request goes through curl, and the edge's own headers say whether it was
 * served from cache.
 *
 * Run: bun scripts/probe-public-pages.ts [--origin https://permapress.xyz] [--samples 3]
 *        [--gap 0] [--json out.json]
 *
 * Routes are found by reading the directories (/posts, /publications, /identities), so the
 * sweep covers one page of each kind that exists right now. Against a local `astro dev` or
 * `astro preview` (`--origin http://localhost:4321`) every first request is a cold render.
 *
 * Vercel's cache key ignores the query string, so a cold render can't be forced on the host:
 * a MISS there means the edge had no entry, and how long it took depends on whether the function
 * instance already had query's Seed JSON cache warm.
 */
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

type Sample = {
  route: string
  kind: string
  i: number
  status: number
  cache: string
  age: string
  region: string
  dnsMs: number
  connectMs: number
  tlsMs: number
  ttfbMs: number
  totalMs: number
  bytes: number
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback
}

const origin = arg('origin', 'https://permapress.xyz').replace(/\/$/, '')
const samples = Number(arg('samples', '3'))
const gapMs = Number(arg('gap', '0'))
const jsonOut = arg('json', '')

function curl(url: string, body = false): { meta: Record<string, unknown>; headers: string; html: string } {
  const res = spawnSync(
    'curl',
    ['-s', '--compressed', '-D', '/dev/stderr', '-o', body ? '-' : '/dev/null', '-w', body ? '' : '%{json}', url],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  if (res.status !== 0) throw new Error(`curl ${url} exited ${res.status}`)
  return { meta: body ? {} : JSON.parse(res.stdout), headers: res.stderr, html: body ? res.stdout : '' }
}

function header(headers: string, name: string): string {
  const m = headers.match(new RegExp(`^${name}:\\s*(.*)$`, 'im'))
  return m ? m[1]!.trim() : '-'
}

function firstHref(html: string, pattern: RegExp): string | null {
  for (const [, href] of html.matchAll(/href="(\/[^"#?]+)"/g)) {
    if (pattern.test(href!)) return href!
  }
  return null
}

/** One route of each kind that exists on the host now. Read from cache, so cheap. */
function discoverRoutes(): { route: string; kind: string }[] {
  const posts = curl(`${origin}/posts`, true).html
  const pubs = curl(`${origin}/publications`, true).html
  const idents = curl(`${origin}/identities`, true).html
  const found: { route: string; kind: string }[] = [
    { route: '/', kind: 'marketing' },
    { route: '/posts', kind: 'index' },
    { route: '/publications', kind: 'index' },
    { route: '/identities', kind: 'index' },
  ]
  const add = (kind: string, href: string | null) => href && found.push({ route: href, kind })
  add('post (bare)', firstHref(posts, /^\/posts\/[^/]+$/))
  add('post (in title)', firstHref(posts, /^\/[a-z0-9-]+-[0-9a-f]{8}\/[^/]+$/))
  add('publication', firstHref(pubs, /^\/[a-z0-9-]+-[0-9a-f]{8}$/))
  add('identity', firstHref(idents, /^\/identities\/[^/]+$/))
  add('portfolio', firstHref(idents, /^\/portfolios\/[^/]+$/))
  return found
}

const ms = (s: unknown) => Math.round(Number(s) * 1000)

function sample(route: string, kind: string, i: number): Sample {
  const { meta, headers } = curl(`${origin}${route}`)
  return {
    route,
    kind,
    i,
    status: Number(meta.http_code),
    cache: header(headers, 'x-vercel-cache'),
    age: header(headers, 'age'),
    region: header(headers, 'x-vercel-id').split('::').slice(0, -1).join('>'),
    dnsMs: ms(meta.time_namelookup),
    connectMs: ms(meta.time_connect),
    tlsMs: ms(meta.time_appconnect),
    ttfbMs: ms(meta.time_starttransfer),
    totalMs: ms(meta.time_total),
    bytes: Number(meta.size_download),
  }
}

const routes = discoverRoutes()
const results: Sample[] = []
for (const { route, kind } of routes) {
  for (let i = 0; i < samples; i++) {
    if (i && gapMs) await new Promise((r) => setTimeout(r, gapMs))
    const s = sample(route, kind, i)
    results.push(s)
    console.log(
      [
        kind.padEnd(16),
        route.slice(0, 48).padEnd(48),
        String(s.status),
        s.cache.padEnd(7),
        `age=${s.age}`.padEnd(8),
        `ttfb=${s.ttfbMs}ms`.padEnd(12),
        `total=${s.totalMs}ms`.padEnd(13),
        `${Math.round(s.bytes / 1024)}KB`,
      ].join(' '),
    )
  }
}

if (jsonOut) {
  writeFileSync(jsonOut, JSON.stringify({ origin, at: new Date().toISOString(), results }, null, 2))
  console.log(`\nwrote ${jsonOut}`)
}
