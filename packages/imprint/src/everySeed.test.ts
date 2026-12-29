// A read past the 500 a list stops at must be whole: a short one would pass for all there is.
import { expect, test } from 'bun:test'
import { everySeed, type SeedPage, type SeedPageOptions } from './everySeed'
import type { ListedSeed } from './listings'

const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`
const seedsOf = (count: number): ListedSeed[] =>
  Array.from({ length: count }, (_, n) => ({ seedUid: uid(n), timeCreated: 2_000_000_000 - n, data: {} }))

/** Pages an array the way query does, keeping what each call asked for. */
function pager(seeds: ListedSeed[], answer: (page: SeedPage, skip: number) => SeedPage = (page) => page) {
  const calls: { schemaName: string; options: SeedPageOptions }[] = []
  const queryBySchema = async (schemaName: string, options: SeedPageOptions): Promise<SeedPage> => {
    calls.push({ schemaName, options })
    const { limit, skip = 0 } = options
    return answer({ items: seeds.slice(skip, skip + limit), hasMore: seeds.length > skip + limit }, skip)
  }
  return { calls, queryBySchema }
}

test('reads every page', async () => {
  const seeds = seedsOf(1200)
  const found = await everySeed(pager(seeds).queryBySchema, 'post')
  expect(found.map((s) => s.seedUid)).toEqual(seeds.map((s) => s.seedUid))
})

test('a missing hasMore means one page', async () => {
  const { calls, queryBySchema } = pager(seedsOf(1200), ({ items }) => ({ items }))
  expect(await everySeed(queryBySchema, 'post')).toHaveLength(500)
  expect(calls).toHaveLength(1)
})

test('lists a seed on two pages once, whatever case its uid is in', async () => {
  const upper = (page: SeedPage): SeedPage => ({
    ...page,
    items: page.items.map((s) => ({ ...s, seedUid: `0x${s.seedUid.slice(2).toUpperCase()}` })),
  })
  const { queryBySchema } = pager(seedsOf(700), (page, skip) => (skip === 0 ? page : upper(page)))
  const found = await everySeed(queryBySchema, 'post')
  expect(found.map((s) => s.seedUid.toLowerCase())).toEqual(seedsOf(700).map((s) => s.seedUid))
})

test('rejects when a later page fails', async () => {
  const { queryBySchema } = pager(seedsOf(1200), (page, skip) => {
    if (skip > 0) throw new Error('indexer down')
    return page
  })
  await expect(everySeed(queryBySchema, 'post')).rejects.toThrow('indexer down')
})

test('asks for uids and no bodies, and passes the wallets on', async () => {
  const wallet = `0x${'0a'.repeat(20)}`
  const { calls, queryBySchema } = pager(seedsOf(1200))
  await everySeed(queryBySchema, 'identity', { attesters: [wallet] })
  expect(calls.length).toBeGreaterThan(1)
  for (const { schemaName, options } of calls) {
    expect(schemaName).toBe('identity')
    expect(options).toMatchObject({ limit: 500, hydrateStorage: false, relations: 'uids', attesters: [wallet] })
  }
})

test('expands related seeds on every page when asked, still without bodies', async () => {
  const { calls, queryBySchema } = pager(seedsOf(1200))
  await everySeed(queryBySchema, 'post', { relations: 'expand' })
  expect(calls.length).toBeGreaterThan(1)
  for (const { options } of calls) expect(options).toMatchObject({ hydrateStorage: false, relations: 'expand' })
})
