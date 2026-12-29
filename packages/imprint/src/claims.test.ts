// Which identity stands in a stand-in's place (0247, 0293, 0348).
import { beforeEach, expect, test } from 'bun:test'
import { claimersOf, resolveClaimed, standInsClaimedBy, type ClaimReads } from './claims'
import type { ListedSeed, ListingsQuery } from './listings'

const OWNER = '0x1111111111111111111111111111111111111111'
const OTHER = '0x2222222222222222222222222222222222222222'

const seeds = new Map<string, ListedSeed>()
/** Stand-in uid → claiming identity uid, as Query answers. */
const claims = new Map<string, string>()
const claimCalls: string[][] = []
let claimsFail = false

const add = (seedUid: string, schemaName: string, data: Record<string, unknown>, attester = OWNER): ListedSeed => {
  const seed = { seedUid, schemaName, attester, timeCreated: 0, data }
  seeds.set(seedUid.toLowerCase(), seed)
  return seed
}
const reads: ClaimReads & Pick<ListingsQuery, 'getSeeds'> = {
  getSeeds: async (uids) =>
    new Map(uids.flatMap((u) => (seeds.has(u.toLowerCase()) ? [[u, seeds.get(u.toLowerCase())!]] : []))),
  getClaims: async (uids) => {
    claimCalls.push([...uids])
    if (claimsFail) throw new Error('EAS did not answer')
    return new Map(uids.flatMap((u) => (claims.has(u.toLowerCase()) ? [[u, { identityUid: claims.get(u.toLowerCase())! }]] : [])))
  },
  claimsByIdentity: async (uid) => {
    if (claimsFail) throw new Error('EAS did not answer')
    return [...claims].filter(([, by]) => by === uid.toLowerCase()).map(([standIn]) => standIn)
  },
}

let standIn: ListedSeed
let jane: ListedSeed

beforeEach(() => {
  seeds.clear()
  claims.clear()
  claimCalls.length = 0
  claimsFail = false
  add('0xpub', 'publication', { name: 'Saltline Press' })
  standIn = add('0xStand', 'identity', { displayName: 'Jane Doe', keptFor: '0xpub' })
  jane = add('0xjane', 'identity', { displayName: 'Jane D.' }, OTHER)
})

test('a claimed stand-in resolves to the claiming identity', async () => {
  claims.set('0xstand', '0xjane')
  expect((await claimersOf([standIn], reads)).get('0xstand')?.seedUid).toBe('0xjane')
  expect((await standInsClaimedBy(jane, reads)).map((s) => s.seedUid)).toEqual(['0xStand'])
})

test('a claim on an identity nobody keeps is ignored', async () => {
  const plain = add('0xplain', 'identity', { displayName: 'Ana' })
  const forged = add('0xforged', 'identity', { displayName: 'Bo', keptFor: '0xpub' }, OTHER)
  claims.set('0xplain', '0xjane').set('0xforged', '0xjane')
  expect((await claimersOf([plain, forged], reads)).size).toBe(0)
  expect(await standInsClaimedBy(jane, reads)).toEqual([])
})

test('a claiming identity that is itself a stand-in is ignored', async () => {
  const b = add('0xb', 'identity', { displayName: 'B', keptFor: '0xpub' })
  claims.set('0xstand', '0xb').set('0xb', '0xstand')
  expect((await claimersOf([standIn, b], reads)).size).toBe(0)
  expect(await standInsClaimedBy(b, reads)).toEqual([])
})

test("a claiming identity that isn't published any more leaves the stand-in", async () => {
  claims.set('0xstand', '0xgone')
  expect((await claimersOf([standIn], reads)).size).toBe(0)
})

test('a claim that names something other than an identity is ignored', async () => {
  claims.set('0xstand', '0xpub')
  expect((await claimersOf([standIn], reads)).size).toBe(0)
})

test('no stand-ins, no claim read', async () => {
  expect((await claimersOf([jane], reads)).size).toBe(0)
  expect((await claimersOf([], reads)).size).toBe(0)
  expect(claimCalls).toEqual([])
})

test('all the stand-ins on a page are one claim read', async () => {
  const pat = add('0xpat', 'identity', { displayName: 'Pat', keptFor: '0xpub' })
  claims.set('0xstand', '0xjane')
  await claimersOf([standIn, jane, pat], reads)
  expect(claimCalls).toEqual([['0xStand', '0xpat']])
})

test('resolveClaimed puts the claimer in the first place it is named, once', async () => {
  const ana = add('0xana', 'identity', { displayName: 'Ana' })
  claims.set('0xstand', '0xjane')
  const read = await resolveClaimed([standIn, ana, jane], reads)
  expect(read.identities.map((i) => i.seedUid)).toEqual(['0xjane', '0xana'])
  expect(read.claimsUnread).toBe(false)
})

test('resolveClaimed keeps the stand-in and says so when the claims could not be read', async () => {
  claimsFail = true
  const warn = console.warn
  console.warn = () => {}
  try {
    expect(await resolveClaimed([standIn], reads)).toEqual({ identities: [standIn], claimsUnread: true })
  } finally {
    console.warn = warn
  }
})
