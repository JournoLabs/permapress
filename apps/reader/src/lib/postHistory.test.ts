// A portfolio's history reads every listed seed's changelog in one getSeeds (0296), and a failed
// read is an empty history (0277). A failed post history is flagged, so its pages take the short,
// no-stale cache headers instead of being kept as a post with no history or a missing version.
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { PortfolioListing } from '@permapress/imprint'
import type { GetSeedResult, SeedRecord } from './query'
import { bodyUnreadCacheHeaders, postCacheHeaders, postPageCacheHeaders } from './cacheHeaders'

const uid = (c: string) => `0x${c.repeat(64)}`
const PORTFOLIO = uid('a')
const SECTION = uid('b')
const CLIP = uid('c')
const VERSION = uid('d')

let n = 0
const change = (at: number, property: string, nextValue: unknown) => ({
  type: 'property' as const,
  at,
  versionUid: VERSION,
  property,
  attestationUid: `0x${String(++n).padStart(64, '0')}`,
  previousValue: undefined,
  nextValue,
})

const records = new Map<string, GetSeedResult>()
const calls: { uids: readonly string[]; options: unknown }[] = []
const seedCalls: string[] = []
let fail = false

mock.module('./query', () => ({
  siteGetSeed: async (uid: string) => {
    seedCalls.push(uid)
    if (fail) throw new Error('indexer down')
    return records.get(uid) ?? null
  },
  siteGetSeeds: async (uids: readonly string[], options: unknown) => {
    calls.push({ uids, options })
    if (fail) throw new Error('indexer down')
    return new Map(uids.flatMap((u) => (records.has(u) ? [[u, records.get(u)!]] : [])))
  },
}))

const { readPortfolioHistory, readPostHistory } = await import('./postHistory')

const portfolio = { seedUid: PORTFOLIO, timeCreated: 100, data: {} } as unknown as SeedRecord
const listing = {
  featured: [],
  sections: [{ id: SECTION, name: 'Radio', clips: [{ id: CLIP.toUpperCase().replace('0X', '0x'), title: 'Tide tables' }] }],
} as unknown as PortfolioListing
const record = (seedUid: string, changelog: ReturnType<typeof change>[]) =>
  ({ seedUid, timeCreated: 100, data: {}, changelog }) as unknown as GetSeedResult

beforeEach(() => {
  records.clear()
  calls.length = 0
  seedCalls.length = 0
  fail = false
  records.set(PORTFOLIO, record(PORTFOLIO, [change(100, 'sections', [SECTION])]))
  records.set(SECTION, record(SECTION, [change(99, 'clips', [CLIP])]))
  records.set(CLIP, record(CLIP, [change(98, 'title', 'Tide tables'), change(5000, 'title', 'Tide tables')]))
})

describe('readPortfolioHistory', () => {
  test('reads the portfolio, its sections and its clips in one getSeeds, and a clip edit is a row', async () => {
    const history = await readPortfolioHistory(portfolio, listing)
    expect(calls).toHaveLength(1)
    expect(seedCalls).toEqual([])
    expect(calls[0]!.uids).toEqual([PORTFOLIO, SECTION, CLIP])
    expect(calls[0]!.options).toMatchObject({ include: 'changelog', changelog: { granularity: 'property' } })
    expect(history.map((p) => p.label)).toEqual(['Edited “Tide tables”', 'First sealed'])
    expect(history[0]!.editedClips[0]!.properties.map((p) => p.property)).toEqual(['title'])
  })

  test('a clip the site hides is neither read nor listed', async () => {
    const hidden = { ...listing, sections: [{ ...listing.sections[0]!, clips: [] }], hiddenClips: [CLIP] }
    const history = await readPortfolioHistory(portfolio, hidden)
    expect(calls[0]!.uids).toEqual([PORTFOLIO, SECTION])
    expect(history.map((p) => p.sections[0]!.addedClips)).toEqual([[]])
  })

  test('a seed the read leaves out has no entries', async () => {
    records.delete(CLIP)
    const history = await readPortfolioHistory(portfolio, listing)
    expect(history.map((p) => p.label)).toEqual(['First sealed'])
  })

  test('a failed read is an empty history', async () => {
    fail = true
    expect(await readPortfolioHistory(portfolio, listing)).toEqual([])
  })
})

const POST = uid('e')
const post = { seedUid: POST, timeCreated: 100, data: {} } as unknown as SeedRecord

describe('readPostHistory', () => {
  test('a read that succeeds is not failed, even with no Publishes', async () => {
    records.set(POST, record(POST, []))
    expect(await readPostHistory(post)).toEqual({ history: [], failed: false })
  })

  test('a failed read is an empty history flagged as failed', async () => {
    fail = true
    expect(await readPostHistory(post)).toEqual({ history: [], failed: true })
  })
})

describe('postCacheHeaders', () => {
  test('a post read in full is cached for 60 s with a stale serve', () => {
    expect(postCacheHeaders({ bodyUnread: false, historyFailed: false, claimsUnread: false })).toEqual(postPageCacheHeaders())
    expect(postPageCacheHeaders()['Cache-Control']).toBe('public, s-maxage=60, stale-while-revalidate=86400')
  })

  test('a failed history read gets 15 s and no stale serve, as an unread body does', () => {
    expect(postCacheHeaders({ bodyUnread: false, historyFailed: true, claimsUnread: false })).toEqual(bodyUnreadCacheHeaders())
    expect(postCacheHeaders({ bodyUnread: true, historyFailed: false, claimsUnread: false })).toEqual(bodyUnreadCacheHeaders())
    expect(bodyUnreadCacheHeaders()['Cache-Control']).toBe('public, s-maxage=15')
  })
})
