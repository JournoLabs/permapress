// Every same-origin `/api/*` call the app makes to permapress-api reaches a proxy function on
// Vercel and the Vite dev proxy, and the proxy forwards it under its own path.
import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const webRoot = import.meta.dir
const vercel = JSON.parse(readFileSync(path.join(webRoot, 'vercel.json'), 'utf8')) as {
  rewrites: { source: string; destination: string }[]
}

// One URL per route shape the app calls (packages/app/src/helpers/*Api.ts and billing/).
const appUrls = [
  '/api/auth/login',
  '/api/billing/status',
  '/api/beta/redeem',
  '/api/auto-publish/preview',
  '/api/auto-publish/automation/confirm',
  '/api/auto-publish/resolve-media/abc123',
  '/api/auto-publish/support/session',
  '/api/handles',
  '/api/handles/check',
  '/api/handles/kaxline',
  '/api/notifications',
  '/api/portfolio/resolve',
  '/api/support-requests/current',
  '/api/support-requests/12/seen',
  '/api/support-requests/12/report',
]

/** The function file Vercel runs for a pathname, or null. `[...path]` matches one segment outside Next.js. */
function functionFor(pathname: string): string | null {
  const rel = pathname.replace(/^\//, '')
  for (const candidate of [`${rel}.ts`, `${rel}/index.ts`]) {
    if (existsSync(path.join(webRoot, candidate))) return candidate
  }
  const parent = path.posix.dirname(rel)
  const catchAll = `${parent}/[...path].ts`
  return parent.startsWith('api') && existsSync(path.join(webRoot, catchAll)) ? catchAll : null
}

/**
 * Vercel checks the filesystem (functions included) before `rewrites`, then applies the first
 * rewrite whose source matches. These sources use only regex groups, so they read as regexes.
 */
function route(url: string): { fn: string | null; forwarded: string } {
  const direct = functionFor(url)
  if (direct) return { fn: direct, forwarded: url }
  for (const { source, destination } of vercel.rewrites) {
    const m = new RegExp(`^${source}$`).exec(url)
    if (!m) continue
    const dest = new URL(destination.replace(/\$(\d+)/g, (_, i) => m[Number(i)] ?? ''), 'http://x')
    const rewritten = dest.searchParams.get('__path')
    // Same rule as proxyBillingRequest in api/_lib/proxy.ts.
    return { fn: functionFor(dest.pathname), forwarded: rewritten ? `/api/${rewritten}` : dest.pathname }
  }
  return { fn: null, forwarded: url }
}

describe('vercel.json + api/ functions', () => {
  for (const url of appUrls) {
    test(`${url} reaches a proxy function under its own path`, () => {
      const { fn, forwarded } = route(url)
      expect(fn).not.toBeNull()
      expect(readFileSync(path.join(webRoot, fn!), 'utf8')).toContain('proxyBillingRequest(req, res)')
      expect(forwarded).toBe(url)
    })
  }

  test('the SPA fallback still takes app routes', () => {
    for (const url of ['/settings', '/settings/premium']) {
      expect(route(url).fn).toBe(null)
      expect(new RegExp(`^${vercel.rewrites.at(-1)!.source}$`).test(url)).toBe(true)
    }
  })
})

describe('vite dev proxy', () => {
  const viteConfig = readFileSync(path.join(webRoot, 'vite.config.ts'), 'utf8')
  const prefixes = [...viteConfig.matchAll(/^\s*'(\/api\/[^']+)': \{/gm)].map((m) => m[1])

  for (const url of appUrls) {
    test(`${url} is proxied`, () => {
      expect(prefixes.some((p) => url === p || url.startsWith(`${p}/`))).toBe(true)
    })
  }
})
