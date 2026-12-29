import {
  CLAIM_ASK_SCHEMA_UID,
  CLAIM_SCHEMA_UID,
  claimKeyDigest,
  decodeClaim,
  decodeClaimAsk,
  getAttestationsFromEas,
  getSeedsByUidsFromEas,
} from '@seedprotocol/eas'
import { getClaims, type Claim } from '@seedprotocol/query'
import type { PublishWallet } from '@seedprotocol/publish'
import type { Hex } from 'viem'
import { claimKeyFor, claimLink, forgetClaimKey, saveClaimKey } from '~/claim/claimKeys'
import { connectManagedWallet } from '~/wallet/seedAccount'

/**
 * Every claim read and write the app makes (0247, 0293, 0348). Reads go to EAS, never the cache or
 * the Reader, and a read that fails rejects rather than saying there is no claim.
 */

export type StandInClaimState =
  | { kind: 'none'; givenBack: { identityUid: string; at: number } | null }
  | { kind: 'asked'; askUids: string[]; askedAt: number; link: string | null }
  | {
      kind: 'claimed'
      identityUid: string
      claimUid: string
      claimedAt: number
      /** The owner claimed it for an identity of their own, with no Ask. */
      own: boolean
      askUids: string[]
    }

export type ClaimLinkState =
  | { kind: 'open'; standInUid: string; ownerAddress: string }
  | { kind: 'claimed'; standInUid: string; identityUid: string; claimUid: string; attester: string }
  /** Claimed, then the owner revoked the Ask. */
  | { kind: 'ended'; standInUid: string; attester: string }
  /** Claimed, then the claimer revoked the Claim. */
  | { kind: 'givenBack'; standInUid: string; attester: string }
  /** Claimed, but no longer shown: its identity was unpublished, or a newer claim replaced it. */
  | { kind: 'used'; standInUid: string; claimUid: string; attester: string }
  /** The byline is claimed through another Ask or none. */
  | { kind: 'used'; standInUid: string }
  | { kind: 'cancelled'; standInUid: string }
  | { kind: 'noKey'; standInUid: string }
  | { kind: 'notFound' }

type Row = Awaited<ReturnType<typeof getAttestationsFromEas>>[number]
type Ask = { uid: string; standInUid: string; key: string | null; at: number; revokedAt: number | null }
/** The Claim that spent an Ask: the first one its key signed, revoked or not. */
type Use = { uid: string; identityUid: string; attester: string; revokedAt: number | null }

/**
 * What this tab wrote, until the indexer lists it. Without these, *Cancel ask* right after asking
 * would find no Ask to revoke, and ending twice would revoke twice.
 */
const sentAsks = new Map<string, { standInUid: string; at: number }>()
const revoked = new Map<string, number>()

const lower = (uid: string) => uid.toLowerCase()
const now = () => Math.floor(Date.now() / 1000)

function revokedAt(row: Row): number | null {
  if (row.revoked || row.revocationTime > 0) return row.revocationTime
  return revoked.get(row.id) ?? null
}

/** Attester by lowercase uid, of the seeds that are still published. */
async function attesters(uids: readonly string[]): Promise<Map<string, string>> {
  const seeds = await getSeedsByUidsFromEas({ uids: [...uids] })
  return new Map(seeds.map((s) => [lower(s.id), lower(s.attester)]))
}

const toAsk = (row: Row): Ask => ({
  uid: row.id,
  standInUid: row.refUID,
  key: decodeClaimAsk(row)?.key ?? null,
  at: row.timeCreated,
  revokedAt: revokedAt(row),
})

/** Anyone can attest a Claim on an Ask. Only one the Ask's key signed spends it. */
async function spentBy(ask: Ask, claims: readonly Row[]): Promise<Use | null> {
  if (!ask.key) return null
  const { recoverMessageAddress } = await import('viem')
  const onAsk = claims
    .filter((c) => c.refUID === ask.uid)
    .sort((a, b) => a.timeCreated - b.timeCreated || (a.id < b.id ? -1 : 1))
  for (const row of onAsk) {
    const claim = decodeClaim(row)
    if (!claim) continue
    const digest = claimKeyDigest({ askUid: ask.uid, identityUid: claim.identity, attester: row.attester })
    const signer = await recoverMessageAddress({
      message: { raw: digest },
      signature: claim.keySignature as Hex,
    }).catch(() => null)
    if (signer?.toLowerCase() !== ask.key) continue
    return { uid: row.id, identityUid: claim.identity, attester: row.attester, revokedAt: revokedAt(row) }
  }
  return null
}

type StandInRecords = {
  live: Claim | null
  /** Unrevoked Asks by the stand-in's attester, newest first. */
  liveAsks: Ask[]
  uses: Map<string, Use>
  /** Unrevoked Claims the owner made for an identity of theirs. */
  ownClaimUids: string[]
}

async function readRecords(standInUids: readonly string[]): Promise<Map<string, StandInRecords>> {
  const uids = [...new Set(standInUids.map(lower))]
  if (!uids.length) return new Map()
  const [owners, live, askRows] = await Promise.all([
    attesters(uids),
    getClaims(uids, { cache: false }),
    getAttestationsFromEas({ schemaUids: [CLAIM_ASK_SCHEMA_UID], refUIDs: uids }),
  ])
  const asks = askRows.filter((row) => owners.get(row.refUID) === row.attester).map(toAsk)
  const listed = new Set(asks.map((a) => a.uid))
  for (const [uid, { standInUid, at }] of sentAsks) {
    if (listed.has(uid)) sentAsks.delete(uid)
    else asks.push({ uid, standInUid, key: null, at, revokedAt: revoked.get(uid) ?? null })
  }
  asks.sort((a, b) => b.at - a.at)
  const claims = await getAttestationsFromEas({
    schemaUids: [CLAIM_SCHEMA_UID],
    refUIDs: [...uids, ...asks.map((a) => a.uid)],
  })
  const out = new Map<string, StandInRecords>()
  for (const uid of uids) {
    const liveAsks = asks.filter((a) => a.standInUid === uid && a.revokedAt === null)
    const uses = new Map<string, Use>()
    for (const ask of liveAsks) {
      const use = await spentBy(ask, claims)
      if (use) uses.set(ask.uid, use)
    }
    const claim = live.get(uid)
    const ended = claim && (revoked.has(claim.claimUid) || (claim.askUid !== null && revoked.has(claim.askUid)))
    out.set(uid, {
      live: claim && !ended ? claim : null,
      liveAsks,
      uses,
      ownClaimUids: claims
        .filter((c) => c.refUID === uid && c.attester === owners.get(uid) && revokedAt(c) === null)
        .map((c) => c.id),
    })
  }
  return out
}

function stateFrom({ live, liveAsks, uses }: StandInRecords): StandInClaimState {
  const askUids = liveAsks.map((a) => a.uid)
  if (live) {
    return {
      kind: 'claimed',
      identityUid: live.identityUid,
      claimUid: live.claimUid,
      claimedAt: live.timeCreated,
      own: live.askUid === null,
      askUids,
    }
  }
  const open = liveAsks.filter((a) => !uses.has(a.uid))
  if (open.length) {
    const withKey = open.map((a) => ({ uid: a.uid, key: claimKeyFor(a.uid) })).find((a) => a.key)
    return {
      kind: 'asked',
      askUids,
      askedAt: open[0].at,
      link: withKey?.key ? claimLink(withKey.uid, withKey.key) : null,
    }
  }
  const back = [...uses.values()]
    .flatMap((u) => (u.revokedAt === null ? [] : [{ identityUid: u.identityUid, at: u.revokedAt }]))
    .sort((a, b) => b.at - a.at)[0]
  return { kind: 'none', givenBack: back ?? null }
}

/** The state of each stand-in, keyed by the uids as given. */
export async function readStandInClaims(
  standInUids: readonly string[],
): Promise<Map<string, StandInClaimState>> {
  const records = await readRecords(standInUids)
  return new Map(standInUids.map((uid) => [uid, stateFrom(records.get(lower(uid))!)]))
}

async function hasKeyOf(ask: Ask): Promise<boolean> {
  const key = claimKeyFor(ask.uid)
  if (!key) return false
  const { privateKeyToAddress } = await import('viem/accounts')
  try {
    return privateKeyToAddress(key).toLowerCase() === ask.key
  } catch {
    return false
  }
}

/** What a claim link can still do. The caller shows what became of a claim to its `attester` only. */
export async function readClaimLink(askUid: string): Promise<ClaimLinkState> {
  const uid = lower(askUid)
  const row = (await getAttestationsFromEas({ schemaUids: [CLAIM_ASK_SCHEMA_UID], ids: [uid] })).find((r) => r.id === uid)
  if (!row) return { kind: 'notFound' }
  const ask = toAsk(row)
  const { standInUid } = ask
  const [owners, live, claims] = await Promise.all([
    attesters([standInUid]),
    getClaims([standInUid], { cache: false }),
    getAttestationsFromEas({ schemaUids: [CLAIM_SCHEMA_UID], refUIDs: [uid] }),
  ])
  const owner = owners.get(standInUid)
  // The stand-in was unpublished: nothing is left to claim.
  if (!owner) return { kind: 'cancelled', standInUid }
  if (owner !== row.attester) return { kind: 'notFound' }

  const use = await spentBy(ask, claims)
  if (use) {
    const { attester } = use
    if (use.revokedAt !== null && (ask.revokedAt === null || use.revokedAt <= ask.revokedAt)) {
      return { kind: 'givenBack', standInUid, attester }
    }
    if (ask.revokedAt !== null) return { kind: 'ended', standInUid, attester }
    if (live.get(standInUid)?.claimUid !== use.uid) return { kind: 'used', standInUid, claimUid: use.uid, attester }
    return { kind: 'claimed', standInUid, identityUid: use.identityUid, claimUid: use.uid, attester }
  }
  if (ask.revokedAt !== null) return { kind: 'cancelled', standInUid }
  // Someone holds the byline through another Ask or none, so this one has nothing to give.
  if (live.has(standInUid)) return { kind: 'used', standInUid }
  if (!(await hasKeyOf(ask))) return { kind: 'noKey', standInUid }
  return { kind: 'open', standInUid, ownerAddress: owner }
}

const loadPublish = () => import('@seedprotocol/publish')

async function revokeAsk(wallet: PublishWallet, uid: string): Promise<void> {
  await (await loadPublish()).revokeClaimAsk({ wallet, uid })
  revoked.set(uid, now())
  forgetClaimKey(uid)
}

async function revokeOwnClaim(wallet: PublishWallet, uid: string): Promise<void> {
  await (await loadPublish()).revokeClaim({ wallet, uid })
  revoked.set(lower(uid), now())
}

/**
 * Revokes every live Ask and own Claim on the stand-in, the live claim's last. The newest live
 * claim wins, so ending only that one could bring an older one back; in this order a failure
 * partway leaves the claim as it was.
 */
async function revokeAll({ live, liveAsks, ownClaimUids }: StandInRecords, wallet: PublishWallet): Promise<void> {
  const ending = live && (live.askUid ?? live.claimUid)
  const steps = [
    ...liveAsks.map((a) => ({ uid: a.uid, revoke: revokeAsk })),
    ...ownClaimUids.map((uid) => ({ uid, revoke: revokeOwnClaim })),
  ]
  const last = steps.filter((s) => s.uid === ending)
  for (const { uid, revoke } of [...steps.filter((s) => s.uid !== ending), ...last]) await revoke(wallet, uid)
}

/** For what the owner does to an unclaimed byline: a claim that landed meanwhile is not theirs to lose here. */
async function readUnclaimed(standInUid: string): Promise<StandInRecords> {
  const records = (await readRecords([standInUid])).get(lower(standInUid))!
  if (records.live) throw new Error('This byline has been claimed since the page was loaded. Reload to see by whom.')
  return records
}

/** Clears the way for a new ask or own claim. */
async function startAfresh(standInUid: string): Promise<PublishWallet> {
  const records = await readUnclaimed(standInUid)
  const wallet = await connectManagedWallet()
  await revokeAll(records, wallet)
  return wallet
}

export async function askToClaim(standInUid: string): Promise<{ askUid: Hex; link: string }> {
  const wallet = await startAfresh(standInUid)
  const { uid, askKey } = await (await loadPublish()).attestClaimAsk({ wallet, standInUid })
  // First: the key exists nowhere else.
  saveClaimKey(uid, askKey)
  sentAsks.set(lower(uid), { standInUid: lower(standInUid), at: now() })
  return { askUid: uid, link: claimLink(uid, askKey) }
}

/** How long to wait for the indexer to list a Claim this tab sent. */
const INDEX_TRIES = 15

/** *That's {identity}*: the owner's own identity takes the byline, with no Ask. */
export async function claimForOwnIdentity(standInUid: string, identityUid: string): Promise<void> {
  const wallet = await startAfresh(standInUid)
  const { uid } = await (await loadPublish()).attestClaim({ wallet, standInUid, identityUid })
  const standIn = lower(standInUid)
  for (let i = 0; i < INDEX_TRIES; i++) {
    const live = await getClaims([standIn], { cache: false }).catch(() => null)
    if (live?.get(standIn)?.claimUid === lower(uid)) return
    await new Promise((done) => setTimeout(done, 1000))
  }
}

/** *Cancel ask*, by the owner. */
export async function cancelAsk(standInUid: string): Promise<void> {
  const records = await readUnclaimed(standInUid)
  if (records.liveAsks.length) await revokeAll(records, await connectManagedWallet())
}

/** *End the claim*, by the owner. */
export async function endAsOwner(standInUid: string): Promise<void> {
  const records = (await readRecords([standInUid])).get(lower(standInUid))!
  if (!records.liveAsks.length && !records.ownClaimUids.length) return
  await revokeAll(records, await connectManagedWallet())
}

/** The contributor's Claim on an Ask (0293): signed by their account and by the link's key. */
export async function attestClaimOnAsk(input: { askUid: string; askKey: Hex; identityUid: string }): Promise<void> {
  const wallet = await connectManagedWallet()
  await (await loadPublish()).attestClaim({ wallet, ...input })
}

/** The identity whose claim on the stand-in is live, or null. */
export async function liveClaimer(standInUid: string): Promise<string | null> {
  const uid = lower(standInUid)
  return (await getClaims([uid], { cache: false })).get(uid)?.identityUid ?? null
}

/** *Give back*, by the claimer. */
export async function giveBack(claimUid: string): Promise<void> {
  await revokeOwnClaim(await connectManagedWallet(), claimUid)
}
