// Every same-origin `/api/*` call the app makes to permapress-api reaches a proxy function on
// Vercel and the Vite dev proxy, and the proxy forwards it under its own path. The proxy function
// passes on the response headers that say how a browser may treat the body.
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import ts from 'typescript'
import { proxyBillingRequest } from './api/_lib/proxy'

const webRoot = import.meta.dir
const vercel = JSON.parse(readFileSync(path.join(webRoot, 'vercel.json'), 'utf8')) as {
  rewrites: { source: string; destination: string }[]
}

const appSrc = path.join(webRoot, '../../packages/app/src')

type Scope = Map<string, string | ts.ArrowFunction>

/**
 * The text of an expression that builds a path, or null when it isn't one. Follows a file's own
 * path helpers (`const base = (id) => `/api/migrations/${id}``). A value known only at run time
 * is `1` when it fills a segment, and nothing when it follows one, where it is a query string.
 */
function pathText(node: ts.Expression, scope: Scope): string | null {
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isIdentifier(node)) {
    const value = scope.get(node.text)
    return typeof value === 'string' ? value : null
  }
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text
    for (const span of node.templateSpans) {
      text += pathText(span.expression, scope) ?? (text.endsWith('/') ? '1' : '')
      text += span.literal.text
    }
    return text
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    const helper = scope.get(node.expression.text)
    if (!helper || typeof helper === 'string' || ts.isBlock(helper.body)) return null
    const inner: Scope = new Map(scope)
    helper.parameters.forEach((param, i) => {
      const name = param.name.getText()
      const arg = node.arguments[i] ?? param.initializer
      const value = arg ? pathText(arg, scope) : null
      if (value === null) inner.delete(name)
      else inner.set(name, value)
    })
    return pathText(helper.body, inner)
  }
  return null
}

/** Every `/api/*` path a source file builds, without its query string. */
function apiPaths(file: string, source: string): string[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const scope: Scope = new Map()
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !initializer) continue
      if (ts.isArrowFunction(initializer)) scope.set(name.text, initializer)
      else if (ts.isStringLiteralLike(initializer)) scope.set(name.text, initializer.text)
    }
  }
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    // A path helper is read where it is called, with its arguments.
    if (ts.isArrowFunction(node) && [...scope.values()].includes(node) && !ts.isBlock(node.body)) return
    // `url.includes('/api/auth')` matches a URL; it doesn't call one.
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ['includes', 'startsWith'].includes(node.expression.name.text)
    ) {
      return visit(node.expression.expression)
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node) || ts.isCallExpression(node)) {
      const text = pathText(node, scope)
      if (text?.startsWith('/api/')) {
        found.push(text.split('?')[0])
        return
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

// The Arweave gateway, not Django: deployed web calls it at VITE_SEED_GATEWAY_PROXY_BASE_URL, and
// vite.config.ts adds its dev proxy only when that is relative.
const NOT_FORWARDED = ['/api/seed-gateway']

const sources = readdirSync(appSrc, { recursive: true, encoding: 'utf8' }).filter(
  (file) => /\.tsx?$/.test(file) && !/\.(test|d)\.tsx?$/.test(file),
)
const appUrls = [
  ...new Set([
    ...sources.flatMap((file) => {
      const source = readFileSync(path.join(appSrc, file), 'utf8')
      return source.includes('/api/') ? apiPaths(file, source) : []
    }),
    // The API sends this path in a response (`mediaProxyUrl`), so no source file builds it.
    '/api/auto-publish/resolve-media/abc123',
  ]),
]
  .filter((url) => !NOT_FORWARDED.includes(url))
  .sort()

describe('the paths read from the app', () => {
  test('include plain, templated and helper-built ones', () => {
    for (const url of [
      '/api/version',
      '/api/auth/payload',
      '/api/handles/1',
      '/api/auto-publish/pipelines/1/runs',
      '/api/support-requests/1/seen',
      '/api/migrations',
      '/api/migrations/1/approve',
    ]) {
      expect(appUrls).toContain(url)
    }
  })
})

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
  // Served in dev by fetchTextProxyPlugin instead of the proxy.
  prefixes.push('/api/fetch-text')

  for (const url of appUrls) {
    test(`${url} is proxied`, () => {
      expect(prefixes.some((p) => url === p || url.startsWith(`${p}/`))).toBe(true)
    })
  }
})

describe('the proxy function', () => {
  const realFetch = globalThis.fetch
  const realOrigin = process.env.PERMAPRESS_API_ORIGIN
  const realSecret = process.env.WEB_PROXY_SECRET
  afterEach(() => {
    globalThis.fetch = realFetch
    if (realSecret === undefined) delete process.env.WEB_PROXY_SECRET
    else process.env.WEB_PROXY_SECRET = realSecret
    if (realOrigin === undefined) delete process.env.PERMAPRESS_API_ORIGIN
    else process.env.PERMAPRESS_API_ORIGIN = realOrigin
  })

  /** The headers the browser gets when the API answers with `upstream`. */
  async function forwardedHeaders(upstream: Record<string, string>): Promise<Record<string, string>> {
    process.env.PERMAPRESS_API_ORIGIN = 'https://api.example.com'
    globalThis.fetch = mock(async () => new Response('bytes', { headers: upstream })) as unknown as typeof fetch
    const sent: Record<string, string> = {}
    const res = {
      setHeader: (name: string, value: string) => void (sent[name.toLowerCase()] = value),
      status: () => res,
      send: () => res,
    }
    const req = { url: '/api/auto-publish/resolve-media/abc123', method: 'GET', headers: {}, query: {} }
    await proxyBillingRequest(req as unknown as VercelRequest, res as unknown as VercelResponse)
    return sent
  }

  test("passes on resolve-media's type, caching and content security headers", async () => {
    const upstream = {
      'content-type': 'image/png',
      'cache-control': 'private, max-age=60',
      'content-security-policy': "default-src 'none'; sandbox",
      'x-content-type-options': 'nosniff',
    }
    expect(await forwardedHeaders(upstream)).toEqual(upstream)
  })

  test('adds none the API did not send, and leaves out the rest', async () => {
    expect(await forwardedHeaders({ 'content-type': 'image/png', server: 'traefik' })).toEqual({
      'content-type': 'image/png',
    })
  })

  /** The headers the API gets when the browser sends `incoming`. */
  async function sentToApi(incoming: Record<string, string>): Promise<Headers> {
    process.env.PERMAPRESS_API_ORIGIN = 'https://api.example.com'
    let sent = new Headers()
    globalThis.fetch = mock(async (_url: string, init: RequestInit) => {
      sent = new Headers(init.headers)
      return new Response('{}')
    }) as unknown as typeof fetch
    const res = { setHeader: () => {}, status: () => res, send: () => res }
    const req = { url: '/api/version', method: 'GET', headers: incoming, query: {} }
    await proxyBillingRequest(req as unknown as VercelRequest, res as unknown as VercelResponse)
    return sent
  }

  // Lowercase, as Node gives incoming header names.
  const forged = { 'x-permapress-client-ip': '198.51.100.9', 'x-permapress-proxy-secret': 'guess' }

  test("tells the API the visitor's address, which Vercel sets, and the shared secret", async () => {
    process.env.WEB_PROXY_SECRET = ' made-up-secret\n'
    const sent = await sentToApi({ ...forged, 'x-forwarded-for': '203.0.113.7' })
    expect(sent.get('x-permapress-client-ip')).toBe('203.0.113.7')
    expect(sent.get('x-permapress-proxy-secret')).toBe('made-up-secret')
  })

  test("sends neither header without a secret or an address, and never the browser's own", async () => {
    delete process.env.WEB_PROXY_SECRET
    const unset = await sentToApi({ ...forged, 'x-forwarded-for': '203.0.113.7' })
    process.env.WEB_PROXY_SECRET = 'made-up-secret'
    const noAddress = await sentToApi(forged)
    for (const sent of [unset, noAddress]) {
      expect(sent.has('x-permapress-client-ip')).toBe(false)
      expect(sent.has('x-permapress-proxy-secret')).toBe(false)
    }
  })
})
