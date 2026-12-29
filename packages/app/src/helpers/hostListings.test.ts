// Reads that must be whole: a claim covers every post its byline is on (0348).
import { beforeEach, expect, mock, test } from 'bun:test'

type Options = {
  limit: number
  skip?: number
  attesters?: string[]
  source?: string
  cache?: boolean
  hydrateStorage?: boolean
  relations?: string
}
type Seed = { seedUid: string; attester: string; timeCreated: number; data: Record<string, unknown> }
const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`
const BYLINE = `0x${'ab'.repeat(32)}`
const OWNER = `0x${'0a'.repeat(20)}`
const STRANGER = `0x${'0c'.repeat(20)}`

let seeds: Seed[]
let calls: Options[]
let failsAt: number | null
/** How the indexer orders the seeds for one page. Those made in the same second have no set order. */
let order: (list: Seed[], skip: number) => Seed[]

const query = await import('@seedprotocol/query')
mock.module('@seedprotocol/query', () => ({
  ...query,
  queryBySchema: async (_schema: string, options: Options) => {
    calls.push(options)
    const { limit, skip = 0, attesters } = options
    if (failsAt !== null && skip >= failsAt) throw new Error('indexer down')
    const all = order(
      seeds.filter((s) => !attesters || attesters.includes(s.attester)),
      skip,
    )
    const items = all.slice(skip, skip + limit)
    return { items, limit, skip, listed: items.length, hasMore: all.length > skip + limit }
  },
}))
const { hostIdentitiesBy, hostPostsNaming } = await import('./hostListings')

const post = (n: number, data: Record<string, unknown>, attester = OWNER): Seed => ({
  seedUid: uid(n),
  attester,
  timeCreated: 2_000_000_000 - n,
  data,
})

beforeEach(() => {
  calls = []
  failsAt = null
  order = (list) => list
  // Newest first. The byline is on the newest, and on some far past the 500 a list reads.
  seeds = Array.from({ length: 3000 }, (_, i) => post(i, { title: `Post ${i}`, authors: [uid(90_000)] }))
  for (const i of [0, 499, 500, 1700, 2999]) seeds[i]!.data.authors = [uid(90_000), BYLINE]
})

test('finds every post that names the identity, on a host with thousands', async () => {
  const found = await hostPostsNaming(BYLINE.toUpperCase().replace('0X', '0x'))
  expect(found.map((p) => p.seedUid)).toEqual([0, 499, 500, 1700, 2999].map(uid))
  for (const call of calls) {
    expect(call).toMatchObject({ source: 'remote', cache: false, hydrateStorage: false, relations: 'uids' })
  }
})

test('keeps an untitled post, and one another wallet published', async () => {
  seeds = [post(1, { authors: [BYLINE] }), post(2, { title: 'By a friend', authors: [BYLINE] }, STRANGER)]
  expect((await hostPostsNaming(BYLINE)).map((p) => p.seedUid)).toEqual([uid(1), uid(2)])
})

test('posts made in one second, listed in another order on the next page, are neither lost nor doubled', async () => {
  seeds = Array.from({ length: 700 }, (_, i) => post(i, { title: `Post ${i}`, authors: [BYLINE] }))
  for (let i = 480; i < 520; i += 1) seeds[i]!.timeCreated = 5
  order = (list, skip) => (skip === 0 ? list : [...list.slice(0, 480), ...list.slice(480, 520).reverse(), ...list.slice(520)])
  const found = await hostPostsNaming(BYLINE)
  expect(found).toHaveLength(700)
  expect(new Set(found.map((p) => p.seedUid)).size).toBe(700)
})

test('a page that fails fails the read: a short list would pass for a whole one', async () => {
  failsAt = 900
  await expect(hostPostsNaming(BYLINE)).rejects.toThrow('indexer down')
})

test('lists the identities one account attested', async () => {
  seeds = [post(1, { displayName: 'Jane D.' }), post(2, { displayName: 'Someone else' }, STRANGER)]
  expect((await hostIdentitiesBy(OWNER)).map((i) => i.seedUid)).toEqual([uid(1)])
  expect(calls[0]).toMatchObject({ attesters: [OWNER], source: 'remote', cache: false })
})
