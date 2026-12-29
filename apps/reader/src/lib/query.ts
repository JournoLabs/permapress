import {
  initializeQueryPlatform,
  claimsByIdentity,
  getClaims,
  getSeed,
  getSeeds,
  queryBySchema,
  type Claim,
  type GetSeedOptions,
  type GetSeedResult,
  type GetSeedsOptions,
  type QueryBySchemaOptions,
  type QueryBySchemaResult,
  type SeedRecord,
} from '@seedprotocol/query'
import { configureEasReadChain } from '@seedprotocol/eas'
import os from 'node:os'
import path from 'node:path'
import { configureMediaRoute, resolveChainProfile, setChainProfile } from '@permapress/imprint'
import { arweaveLinkTx, MEDIA_ROUTE_PATH, registerOurGateway } from './mediaGateways'
import seedSchema from '../../../../packages/app/seedSchema.json'

/**
 * The host's chain (`PUBLIC_CHAIN`, `PUBLIC_CHAIN_ID`, … — "Design: Permapress without a fixed chain").
 * Set at import so seal links on every record page follow it. Unset: OP Sepolia.
 */
export const siteChainProfile = resolveChainProfile((key) => {
  const name = `PUBLIC_${key}`
  return process.env[name] ?? (import.meta.env as Record<string, string | undefined>)[name]
})
setChainProfile(siteChainProfile)

// Query's file cache defaults to ./cache, which is read-only in a Vercel function: every write
// failed and the directory error was logged once per isolate. /tmp is writable there. An explicit
// CACHE_DIR wins; CACHE_ENABLED=false turns the cache off.
if (process.env.VERCEL && !process.env.CACHE_DIR) {
  process.env.CACHE_DIR = path.join(os.tmpdir(), 'seed-query-cache')
}

/**
 * Set at import with the chain: Query reads through our gateway first, and media on record pages
 * names the host's `/media/{tx}` (0239).
 */
registerOurGateway()
configureMediaRoute({ path: MEDIA_ROUTE_PATH, linkTx: arweaveLinkTx })

let ready: Promise<void> | null = null

/**
 * Public HTTP gateway for `@seedprotocol/query` assembly + hydration.
 * Prefer arweave.net over ar.seedprotocol.io (often unreachable). Hyper is an
 * authoring-app sidecar path — not available on the Astro public host.
 */
const PUBLIC_ARWEAVE_DOMAIN = 'arweave.net'

/**
 * Query reads EAS on the host's chain. `initializeQueryPlatform` takes no chain, so set it on
 * `@seedprotocol/eas` directly; without an indexer the site has nothing to read.
 */
function configureSiteEasChain(): void {
  const indexerUrl = siteChainProfile.easGraphqlUrl
  if (!indexerUrl) {
    throw new Error(
      `No EAS indexer for ${siteChainProfile.name} (chain ${siteChainProfile.id}). Set PUBLIC_CHAIN_EAS_GRAPHQL_URL.`,
    )
  }
  configureEasReadChain('sdk', { chainId: siteChainProfile.id, indexerUrl })
}

/**
 * Init once per isolate — decision 0082. A failed init is forgotten, so the next request tries
 * again instead of failing until the isolate is recycled.
 */
export async function ensureQuery(): Promise<void> {
  if (!ready) {
    configureSiteEasChain()
    ready = initializeQueryPlatform({
      arweaveDomain: PUBLIC_ARWEAVE_DOMAIN,
      // List relations come back under their schema keys: `featured`, not `featureds`.
      models: seedSchema.models,
    }).catch((err) => {
      ready = null
      throw err
    })
  }
  await ready
}

export async function siteGetSeed(
  seedUid: string,
  options?: Pick<
    GetSeedOptions,
    'hydrateStorage' | 'cache' | 'relations' | 'include' | 'changelog' | 'versionUid' | 'asOf'
  >,
): Promise<GetSeedResult | null> {
  await ensureQuery()
  return getSeed(seedUid, options)
}

/**
 * Many seeds in one set of requests; `pins` reads some at a version as of a time (0211), and
 * `include: 'changelog'` adds each one's changelog.
 */
export async function siteGetSeeds(
  seedUids: readonly string[],
  options?: Pick<GetSeedsOptions, 'hydrateStorage' | 'pins' | 'relations' | 'include' | 'changelog'>,
): Promise<Map<string, GetSeedResult>> {
  await ensureQuery()
  return getSeeds(seedUids, options)
}

export async function siteQueryBySchema(
  schemaName: string,
  options?: Pick<
    QueryBySchemaOptions,
    'limit' | 'skip' | 'attesters' | 'hydrateStorage' | 'uidPrefix' | 'relations'
  >,
): Promise<QueryBySchemaResult> {
  await ensureQuery()
  return queryBySchema(schemaName, options)
}

/** The live claim on each stand-in (0293). It rejects when EAS doesn't answer. */
export async function siteGetClaims(standInUids: readonly string[]): Promise<Map<string, Claim>> {
  await ensureQuery()
  return getClaims(standInUids)
}

/** The stand-ins whose live claim names this identity (0293). */
export async function siteClaimsByIdentity(identityUid: string): Promise<string[]> {
  await ensureQuery()
  return claimsByIdentity(identityUid)
}

export type { SeedRecord, GetSeedResult, QueryBySchemaResult }
