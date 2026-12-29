/**
 * Times each public route's data path cold, through the site's own `resolve` and `listings`
 * modules: what the page awaits before it renders, and the requests it sends by host. Each route
 * runs in a fresh process with query's cache on (as on the host) in an empty CACHE_DIR, so
 * repeated reads within a route hit the cache and nothing carries over between routes.
 *
 * With --warm, each process runs the route once untimed and times the second run: a function
 * instance that has served the route before, its query cache filled.
 *
 * Run (from repo root): bun scripts/profile-reader-routes.ts [--runs 3] [--warm]
 *   [--post posts-segment] [--pub pub-segment] [--titled post-segment] [--identity id-segment]
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback
}

const segments = {
  post: arg('post', 'test-post-3-9831b6ff'),
  pub: arg('pub', 'deai-news-489bca1b'),
  titled: arg('titled', 'claude-update-targets-propaganda-elections-verbal-abuse-fd8c50ca'),
  identity: arg('identity', 'deai-news-staff-7fb2cac7'),
}

const ROUTES = ['/posts', '/publications', '/identities', 'post', 'titled post', 'publication', 'identity'] as const
type Route = (typeof ROUTES)[number]

async function runRoute(route: Route): Promise<string> {
  const lib = '../apps/reader/src/lib'
  const resolve = await import(`${lib}/resolve`)
  const listings = await import(`${lib}/listings`)
  const { publicationPath, identityPath } = await import('@permapress/imprint')
  // Before postByline: the post pages read each author, then the publication, one at a time.
  // postByline read the authors and the publication pointer; postAuthors reads only the authors.
  const { siteGetSeed } = await import(`${lib}/query`)
  const { relationUid, relationUids } = await import('@permapress/imprint')
  const postByline = resolve.postAuthors
    ? async (post: { data: Record<string, unknown> }) => {
        const read = await resolve.postAuthors(post)
        // An array before claims (0348), then `{ authors, claimsUnread }`.
        return { authors: Array.isArray(read) ? read : read.authors }
      }
    : (resolve.postByline ??
      (async (post: { data: Record<string, unknown> }) => {
        const authors = []
        for (const uid of relationUids(post.data.authors)) {
          const a = await siteGetSeed(uid)
          if (a) authors.push(a)
        }
        const pubUid = relationUid(post.data.publication)
        return { authors, pointed: pubUid ? await siteGetSeed(pubUid) : null }
      }))
  const ok = (r: { status: string; seed?: unknown }, what: string) => {
    if (r.status !== 'ok') throw new Error(`${what}: ${r.status}`)
    return r.seed as { seedUid: string; attester?: string; data: Record<string, unknown> }
  }
  switch (route) {
    case '/posts':
      return `${(await listings.postDirectory()).length} cards`
    case '/publications':
      return `${(await listings.publicationDirectory()).length} rows`
    case '/identities':
      return `${(await listings.identityDirectory()).rows.length} rows`
    case 'post': {
      const post = ok(await resolve.resolveHostPost(segments.post), 'post')
      const { authors } = await postByline(post)
      return `${authors.length} authors`
    }
    case 'titled post': {
      const pub = ok(await resolve.resolvePublicationSegment(segments.pub, publicationPath), 'pub')
      const post = ok(await resolve.resolvePostUnderPublication(pub, segments.titled), 'post')
      const { authors } = await postByline(post)
      return `${authors.length} authors`
    }
    case 'publication': {
      const pub = ok(await resolve.resolvePublicationSegment(segments.pub, publicationPath), 'pub')
      const posts = await listings.postsForPublication(pub)
      const { people } = await listings.publicationPeople(pub, posts)
      return `${posts.length} posts, ${people.length} people`
    }
    case 'identity': {
      const identity = ok(await resolve.resolveIdentitySegment(segments.identity, identityPath), 'identity')
      const [posts] = await Promise.all([
        listings.postsForIdentity(identity.seedUid),
        listings.publicationsByUid(),
      ])
      return `${posts.length} posts`
    }
  }
}

const child = process.env.PROFILE_ROUTE as Route | undefined
if (child) {
  const hosts = new Map<string, number>()
  const realFetch = globalThis.fetch
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const host = new URL(url).host
    hosts.set(host, (hosts.get(host) ?? 0) + 1)
    return realFetch(input, init)
  }) as typeof fetch
  // Imports and query's bootstrap are not part of the route.
  const { ensureQuery } = await import('../apps/reader/src/lib/query')
  await ensureQuery()
  if (process.env.PROFILE_WARM) {
    await runRoute(child)
    hosts.clear()
  }
  const t0 = performance.now()
  const note = await runRoute(child)
  const ms = Math.round(performance.now() - t0)
  const reqs = [...hosts].map(([h, n]) => `${h.split('.')[0]} ×${n}`).join(', ')
  console.log(JSON.stringify({ ms, note, reqs }))
  process.exit(0)
}

const runs = Number(arg('runs', '3'))
for (const route of ROUTES) {
  const times: number[] = []
  let last = { note: '', reqs: '' }
  for (let i = 0; i < runs; i++) {
    const dir = mkdtempSync(join(tmpdir(), 'pp-query-cache-'))
    // The bun running this script, so a shell without bun on PATH still works.
    const res = spawnSync(process.execPath, [import.meta.path], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PROFILE_ROUTE: route,
        CACHE_ENABLED: 'true',
        CACHE_DIR: dir,
        ...(process.argv.includes('--warm') ? { PROFILE_WARM: '1' } : {}),
      },
    })
    rmSync(dir, { recursive: true, force: true })
    const line = res.stdout?.trim().split('\n').pop() ?? ''
    if (res.error || res.status !== 0 || !line.startsWith('{')) {
      const why = res.error?.message ?? res.stderr?.trim().split('\n').slice(-3).join(' | ')
      console.log(`${route.padEnd(14)} failed: ${why}`)
      break
    }
    const out = JSON.parse(line)
    times.push(out.ms)
    last = out
  }
  if (!times.length) continue
  const median = [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
  console.log(
    `${route.padEnd(14)} median ${String(median).padStart(6)}ms  [${times.join(', ')}]  ${last.note.padEnd(20)} ${last.reqs}`,
  )
}
