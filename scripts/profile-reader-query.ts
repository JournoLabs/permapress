/**
 * Times the `@seedprotocol/query` calls the public web tier makes, cold, from this machine:
 * wall time, and the requests each call sends by host. Configured as `apps/reader/src/lib/query.ts`
 * configures the host (its chain, arweave.net), with the query cache off unless CACHE_ENABLED=true.
 *
 * Run: bun scripts/profile-reader-query.ts [--trunc 9831b6ff] [--only allPosts,uidPrefix]
 */
import { initializeQueryPlatform, queryBySchema, getSeed } from '@seedprotocol/query'
import { configureEasReadChain } from '@seedprotocol/eas'
import { resolveChainProfile } from '@permapress/imprint'

process.env.CACHE_ENABLED ??= 'false'

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

type Hit = { host: string; ms: number; bytes: number }
let hits: Hit[] = []
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const t0 = performance.now()
  const res = await realFetch(input, init)
  const len = Number(res.headers.get('content-length') ?? 0)
  hits.push({ host: new URL(url).host, ms: performance.now() - t0, bytes: len })
  return res
}) as typeof fetch

const chain = resolveChainProfile((key) => process.env[`PUBLIC_${key}`])
configureEasReadChain('sdk', { chainId: chain.id, indexerUrl: chain.easGraphqlUrl! })
await initializeQueryPlatform({ arweaveDomain: 'arweave.net' })
console.log(`chain ${chain.name} (${chain.id}), cache ${process.env.CACHE_ENABLED}\n`)

async function time(label: string, run: () => Promise<string>) {
  hits = []
  const t0 = performance.now()
  const note = await run()
  const ms = Math.round(performance.now() - t0)
  const byHost = new Map<string, { n: number; ms: number; bytes: number }>()
  for (const h of hits) {
    const e = byHost.get(h.host) ?? { n: 0, ms: 0, bytes: 0 }
    e.n++
    e.ms = Math.max(e.ms, h.ms)
    e.bytes += h.bytes
    byHost.set(h.host, e)
  }
  const hosts = [...byHost]
    .map(([host, e]) => `${host} ×${e.n} (slowest ${Math.round(e.ms)}ms, ${Math.round(e.bytes / 1024)}KB)`)
    .join(', ')
  console.log(`${label.padEnd(44)} ${String(ms).padStart(6)}ms  ${note.padEnd(12)} ${hosts}`)
}

const only = arg('only')?.split(',')
const want = (name: string) => !only || only.includes(name)

let trunc = arg('trunc')
let sampleUid: string | undefined

if (want('allPosts')) {
  await time("queryBySchema('post', 500)", async () => {
    const { items } = await queryBySchema('post', { limit: 500 })
    sampleUid = items[0]?.seedUid
    trunc ??= sampleUid?.replace(/^0x/, '').slice(0, 8)
    return `${items.length} items`
  })
  await time("queryBySchema('post', 500, no hydrate)", async () => {
    const { items } = await queryBySchema('post', { limit: 500, hydrateStorage: false })
    return `${items.length} items`
  })
}
if (want('pubs')) {
  await time("queryBySchema('publication', 500)", async () => {
    const { items } = await queryBySchema('publication', { limit: 500 })
    return `${items.length} items`
  })
  await time("queryBySchema('identity', 500)", async () => {
    const { items } = await queryBySchema('identity', { limit: 500 })
    return `${items.length} items`
  })
}
if (want('uidPrefix') && trunc) {
  await time(`queryBySchema('post', uidPrefix ${trunc})`, async () => {
    const { items } = await queryBySchema('post', { uidPrefix: trunc, limit: 5 })
    sampleUid ??= items[0]?.seedUid
    return `${items.length} items`
  })
  await time(`  …no hydrate`, async () => {
    const { items } = await queryBySchema('post', { uidPrefix: trunc, limit: 5, hydrateStorage: false })
    return `${items.length} items`
  })
}
if (want('getSeed') && sampleUid) {
  await time(`getSeed(${sampleUid.slice(0, 10)}…)`, async () => {
    const seed = await getSeed(sampleUid!)
    return seed ? 'found' : 'null'
  })
}
process.exit(0)
