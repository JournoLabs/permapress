import { getSeed, getSeeds, queryBySchema, setQueryModels } from '@seedprotocol/query'
import { createListings } from '@permapress/imprint'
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
 * - `source: 'remote'` on every call. The SDK registers the local database as a query source;
 *   the host has no local database, so Preview must not read it either.
 */
export const hostGetSeed = (seedUid: string, options?: { hydrateStorage?: boolean }) =>
  getSeed(seedUid, { ...options, source: 'remote' })

export const hostListings = createListings({
  queryBySchema: (schemaName, options) => queryBySchema(schemaName, { ...options, source: 'remote' }),
  getSeeds: (seedUids, options) => getSeeds(seedUids, { ...options, source: 'remote' }),
})
