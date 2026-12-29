import { claimsByIdentity, getClaims, getSeed, getSeeds, queryBySchema, setQueryModels } from '@seedprotocol/query'
import {
  claimersOf,
  claimsOr,
  createListings,
  everySeed,
  postPublishedTimeMs,
  relationUids,
  type ListedSeed,
  type ListingsQuery,
} from '@permapress/imprint'
import seedSchema from '../../seedSchema.json'

setQueryModels(seedSchema.models)

/**
 * The host's lists, read the way `apps/reader` reads them (0189): remote EAS through
 * `@seedprotocol/query`, filtered by the same `createListings`.
 *
 * Two differences from the site, both about this being a browser with the SDK running:
 * - No `initializeQueryPlatform` options. Since Seed 0.7.3 query's bootstrap keeps the EAS and
 *   Arweave clients the SDK registered, so it reads on the chain and indexer `seedConfig` gave
 *   it. That needs one copy of `@seedprotocol/eas` and `@seedprotocol/arweave` on the page;
 *   with two, query throws `DuplicateEasModuleError` / `DuplicateArweaveModuleError`. The models
 *   that name List relations are set here instead, for the same reason.
 * - `source: 'remote'` on every call that takes one; the claim reads are always remote. The SDK registers the local database as a query source;
 *   the host has no local database, so Preview must not read it either.
 */
export const hostGetSeed = (seedUid: string, options?: { hydrateStorage?: boolean }) =>
  getSeed(seedUid, { ...options, source: 'remote' })

const hostQuery: ListingsQuery = {
  queryBySchema: (schemaName, options) => queryBySchema(schemaName, { ...options, source: 'remote' }),
  getSeeds: (seedUids, options) => getSeeds(seedUids, { ...options, source: 'remote' }),
  getClaims: (standInUids) => getClaims(standInUids),
  claimsByIdentity: (identityUid) => claimsByIdentity(identityUid),
}

export const hostListings = createListings(hostQuery)

/**
 * The identity the host prints in each claimed stand-in's place (0348), by the stand-in's lowercase
 * uid. Empty when EAS doesn't answer, as the host prints the stand-in then.
 */
export async function hostClaimers(identityUids: readonly string[]): Promise<Map<string, ListedSeed>> {
  if (!identityUids.length) return new Map()
  const read = async () => claimersOf([...(await hostQuery.getSeeds(identityUids)).values()], hostQuery)
  return (await claimsOr(new Map<string, ListedSeed>(), read())).value
}

/** Identities by lowercase uid, as the host reads them. One that isn't on the host has no entry. */
export async function hostIdentities(identityUids: readonly string[]): Promise<Map<string, ListedSeed>> {
  if (!identityUids.length) return new Map()
  const seeds = await hostQuery.getSeeds(identityUids)
  return new Map([...seeds.values()].map((seed) => [seed.seedUid.toLowerCase(), seed]))
}

/** The stand-ins whose live claim names this identity, read from EAS and never the cache. */
export const hostClaimedBy = (identityUid: string): Promise<string[]> => claimsByIdentity(identityUid, { cache: false })

/** `everySeed`, read from EAS and not the cache. */
const everyHostSeed = (schemaName: string, options?: { attesters?: readonly string[] }): Promise<ListedSeed[]> =>
  everySeed((name, page) => queryBySchema(name, { ...page, source: 'remote', cache: false }), schemaName, options)

/**
 * Every published post that names this identity, newest first. Unlike the lists, it has no cap and
 * keeps untitled posts: a claim covers them all (0348). Any wallet's post may name the identity, so
 * this reads the whole host.
 */
export async function hostPostsNaming(identityUid: string): Promise<ListedSeed[]> {
  const uid = identityUid.toLowerCase()
  const publishedAt = (post: ListedSeed) => postPublishedTimeMs(post.data, post.timeCreated)
  return (await everyHostSeed('post'))
    .filter((post) => relationUids(post.data.authors).some((author) => author.toLowerCase() === uid))
    .sort((a, b) => publishedAt(b) - publishedAt(a))
}

/** The published identities this account attested. */
export const hostIdentitiesBy = (attester: string): Promise<ListedSeed[]> => everyHostSeed('identity', { attesters: [attester] })
