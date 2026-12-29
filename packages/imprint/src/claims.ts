import type { ListedSeed, ListingsQuery } from './listings'
import { relationUid, standInKeeper, uniqueUids } from './seedData'

/**
 * Which identity stands in a stand-in's place while a claim on it is live (0247, 0293, 0348). The
 * record keeps naming the stand-in; a host resolves the claim when it reads. Query decides which
 * claim is live; this decides whether a host may print it.
 */

/** The claim reads, from `@seedprotocol/query`. Imprint doesn't depend on it, so callers pass them in. */
export type ClaimReads = {
  getClaims: (standInUids: readonly string[]) => Promise<ReadonlyMap<string, { identityUid: string }>>
  claimsByIdentity: (identityUid: string) => Promise<readonly string[]>
}

type Reads = ClaimReads & Pick<ListingsQuery, 'getSeeds'>

const key = (uid: string) => uid.toLowerCase()

export const isIdentity = (seed: ListedSeed) => !seed.schemaName || seed.schemaName.toLowerCase() === 'identity'

async function seedsByUid(uids: string[], reads: Reads): Promise<Map<string, ListedSeed>> {
  if (!uids.length) return new Map()
  return new Map([...(await reads.getSeeds(uids)).values()].map((seed) => [key(seed.seedUid), seed]))
}

/** The identities a publication really keeps (0246). `keptFor` alone is a pointer anyone can seal. */
async function realStandIns(identities: readonly ListedSeed[], reads: Reads): Promise<ListedSeed[]> {
  const pubs = await seedsByUid(uniqueUids(identities.flatMap((i) => relationUid(i.data.keptFor) ?? [])), reads)
  return identities.filter((identity) => isIdentity(identity) && standInKeeper(identity, pubs))
}

/**
 * Claiming identity by lowercase stand-in uid. Only real stand-ins are keys, and a claimer that is
 * itself one is left out, so two records can't stand in for each other. One claim read for the lot.
 */
export async function claimersOf(
  identities: readonly ListedSeed[],
  reads: Reads,
): Promise<Map<string, ListedSeed>> {
  const standIns = await realStandIns(identities, reads)
  if (!standIns.length) return new Map()
  const claims = await reads.getClaims(standIns.map((s) => s.seedUid))
  const claimers = await seedsByUid(uniqueUids([...claims.values()].map((c) => c.identityUid)), reads)
  const keptToo = new Set((await realStandIns([...claimers.values()], reads)).map((s) => key(s.seedUid)))
  const out = new Map<string, ListedSeed>()
  for (const [standInUid, { identityUid }] of claims) {
    const claimer = claimers.get(key(identityUid))
    if (claimer && isIdentity(claimer) && !keptToo.has(key(identityUid))) out.set(key(standInUid), claimer)
  }
  return out
}

/** The real stand-ins whose live claim names this identity; [] when it is itself a stand-in. */
export async function standInsClaimedBy(identity: ListedSeed, reads: Reads): Promise<ListedSeed[]> {
  const uids = await reads.claimsByIdentity(identity.seedUid)
  if (!uids.length || !isIdentity(identity)) return []
  const [claimed, itself] = await Promise.all([
    seedsByUid([...uids], reads).then((seeds) => realStandIns([...seeds.values()], reads)),
    realStandIns([identity], reads),
  ])
  return itself.length ? [] : claimed
}

/**
 * A claim read whose failure a page can live with: it prints the stand-in, and `claimsUnread` tells
 * the caller not to keep the page for long.
 */
export async function claimsOr<T>(fallback: T, read: Promise<T>): Promise<{ value: T; claimsUnread: boolean }> {
  try {
    return { value: await read, claimsUnread: false }
  } catch (err) {
    console.warn('claim read failed', err)
    return { value: fallback, claimsUnread: true }
  }
}

/** Identities as a page names them today: a claimed stand-in's claimer in its place, each person once. */
export async function resolveClaimed(
  identities: readonly ListedSeed[],
  reads: Reads,
): Promise<{ identities: ListedSeed[]; claimsUnread: boolean }> {
  const { value: claimers, claimsUnread } = await claimsOr(new Map<string, ListedSeed>(), claimersOf(identities, reads))
  const named = new Map<string, ListedSeed>()
  for (const identity of identities) {
    const today = claimers.get(key(identity.seedUid)) ?? identity
    if (!named.has(key(today.seedUid))) named.set(key(today.seedUid), today)
  }
  return { identities: [...named.values()], claimsUnread }
}
