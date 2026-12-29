import type { ListedSeed } from './listings'

/** One page of a schema's seeds. Without `hasMore`, it is the last. */
export type SeedPage = { items: ListedSeed[]; hasMore?: boolean }

export type SeedPageOptions = {
  limit: number
  skip?: number
  /** Only seeds one of these wallets attested. */
  attesters?: readonly string[]
  /** `false` skips fetching each post's Html body from Arweave. */
  hydrateStorage?: boolean
  /** `'uids'` skips fetching related seeds: each relation is its uid, under its schema key (query 0.7.13). */
  relations?: 'expand' | 'uids'
}

const PAGE = 500
/**
 * How far a page reaches back into the one before. EAS orders by the second only, so seeds made in
 * the same second may be listed in another order on the next page, and one revoked meanwhile moves
 * the rest up. Without this, either could slip a seed between two pages.
 */
const OVERLAP = 50
const AT_ONCE = 4

/**
 * Every seed of a schema, past the 500 a list stops at, without bodies. Related seeds are their uids
 * unless `relations` is `'expand'`. Rejects if any page fails: a short list would pass for a whole
 * one.
 */
export async function everySeed(
  queryBySchema: (schemaName: string, options: SeedPageOptions) => Promise<SeedPage>,
  schemaName: string,
  options: Pick<SeedPageOptions, 'attesters' | 'relations'> = {},
): Promise<ListedSeed[]> {
  const page = (n: number) =>
    queryBySchema(schemaName, {
      relations: 'uids',
      ...options,
      limit: PAGE,
      skip: n * (PAGE - OVERLAP),
      hydrateStorage: false,
    })
  const pages = [await page(0)]
  while (pages.at(-1)!.hasMore) {
    pages.push(...(await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => page(pages.length + i)))))
  }
  return [...new Map(pages.flatMap((p) => p.items).map((seed) => [seed.seedUid.toLowerCase(), seed])).values()]
}
