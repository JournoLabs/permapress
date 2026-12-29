// What the app reads and writes about a claim, against made-up EAS rows and real key signatures.
import { beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { Hex } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'

const dom = new JSDOM('<!doctype html>', { url: 'https://app.example.com/identities' })
Object.assign(globalThis, { window: dom.window, localStorage: dom.window.localStorage })

type Row = {
  id: string
  schemaId: string
  attester: string
  recipient: string
  refUID: string
  decodedDataJson: string
  timeCreated: number
  revoked: boolean
  revocationTime: number
}
let next = 0
const uid = () => `0x${(++next).toString(16).padStart(64, '0')}` as Hex
const OWNER = `0x${'0a'.repeat(20)}`
const JANE = `0x${'0b'.repeat(20)}`
const STRANGER = `0x${'0c'.repeat(20)}`

let rows: Row[] = []
let seeds = new Map<string, string>()
let live = new Map<string, { identityUid: string; claimUid: string; askUid: string | null; timeCreated: number }>()
let readFails = false
const calls: { name: string; wallet: unknown; uid?: string; identityUid?: string; standInUid?: string }[] = []
const WALLET = { managed: true }

const eas = await import('@seedprotocol/eas')
mock.module('@seedprotocol/eas', () => ({
  ...eas,
  // As the real one: a row matches by refUID, or by attester, or by uid.
  getAttestationsFromEas: async (q: { schemaUids: string[]; refUIDs?: string[]; attesters?: string[]; ids?: string[] }) => {
    if (readFails) throw new Error('indexer down')
    return rows
      .filter(
        (r) =>
          q.schemaUids.includes(r.schemaId) &&
          (q.refUIDs?.includes(r.refUID) || q.attesters?.includes(r.attester) || q.ids?.includes(r.id)),
      )
      .sort((a, b) => b.timeCreated - a.timeCreated)
  },
  getSeedsByUidsFromEas: async ({ uids }: { uids: string[] }) =>
    uids.flatMap((id) => (seeds.has(id) ? [{ id, attester: seeds.get(id), revoked: false }] : [])),
}))
const query = await import('@seedprotocol/query')
mock.module('@seedprotocol/query', () => ({
  ...query,
  getClaims: async (uids: string[], options?: { cache?: boolean }) => {
    expect(options?.cache).toBe(false)
    return new Map(uids.flatMap((id) => (live.has(id) ? [[id, live.get(id)!] as const] : [])))
  },
}))
let connectFails = false
mock.module('~/wallet/seedAccount', () => ({
  connectManagedWallet: async () => {
    if (connectFails) throw new Error('Could not connect the managed publishing account.')
    return WALLET
  },
}))
const publish = await import('@seedprotocol/publish')
let askAnswer: { uid: Hex; askKey: Hex }
let revokeFails: string | null = null
mock.module('@seedprotocol/publish', () => ({
  ...publish,
  attestClaimAsk: async (p: { wallet: unknown; standInUid: string }) => {
    calls.push({ name: 'attestClaimAsk', ...p })
    askAnswer = { uid: uid(), askKey: generatePrivateKey() }
    return askAnswer
  },
  attestClaim: async (p: { wallet: unknown; standInUid: string; identityUid: string }) => {
    calls.push({ name: 'attestClaim', ...p })
    const claimUid = uid()
    live.set(p.standInUid, { identityUid: p.identityUid, claimUid, askUid: null, timeCreated: 900 })
    return { uid: claimUid }
  },
  revokeClaimAsk: async (p: { wallet: unknown; uid: string }) => {
    if (revokeFails === p.uid) throw new Error('rejected')
    calls.push({ name: 'revokeClaimAsk', ...p })
  },
  revokeClaim: async (p: { wallet: unknown; uid: string }) => void calls.push({ name: 'revokeClaim', ...p }),
}))

const claims = await import('./standInClaims')
const { claimKeyFor, saveClaimKey } = await import('./claimKeys')

let standIn: Hex
let identity: Hex
beforeEach(() => {
  rows = []
  live = new Map()
  calls.length = 0
  readFails = connectFails = false
  revokeFails = null
  localStorage.clear()
  standIn = uid()
  identity = uid()
  seeds = new Map([
    [standIn, OWNER],
    [identity, JANE],
  ])
})

const row = (r: Pick<Row, 'schemaId' | 'attester' | 'refUID' | 'timeCreated'>, fields: object): Row => {
  const made: Row = {
    id: uid(),
    recipient: OWNER,
    revoked: false,
    revocationTime: 0,
    ...r,
    decodedDataJson: JSON.stringify(Object.entries(fields).map(([name, value]) => ({ name, value: { name, value } }))),
  }
  rows.push(made)
  return made
}
const askKeys = new Map<string, Hex>()
function ask(at: number, attester = OWNER): Row {
  const key = generatePrivateKey()
  const made = row(
    { schemaId: eas.CLAIM_ASK_SCHEMA_UID, attester, refUID: standIn, timeCreated: at },
    { key: privateKeyToAccount(key).address },
  )
  askKeys.set(made.id, key)
  return made
}
async function claim(on: Row, at: number, { signed = true, isLive = true } = {}): Promise<Row> {
  const digest = eas.claimKeyDigest({ askUid: on.id, identityUid: identity, attester: JANE })
  const signer = privateKeyToAccount(signed ? askKeys.get(on.id)! : generatePrivateKey())
  const key_signature = await signer.signMessage({ message: { raw: digest } })
  const made = row(
    { schemaId: eas.CLAIM_SCHEMA_UID, attester: JANE, refUID: on.id, timeCreated: at },
    { identity, key_signature },
  )
  if (signed && isLive) live.set(standIn, { identityUid: identity, claimUid: made.id, askUid: on.id, timeCreated: at })
  return made
}
function revoke(r: Row, at: number): void {
  Object.assign(r, { revoked: true, revocationTime: at })
  const claimed = live.get(standIn)
  if (claimed && (claimed.claimUid === r.id || claimed.askUid === r.id)) live.delete(standIn)
}
const stateOf = async () => (await claims.readStandInClaims([standIn])).get(standIn)
const did = () => calls.map((c) => [c.name, c.uid ?? c.standInUid])

test('a stand-in nobody was asked about', async () => {
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
})

test('an Ask from another device has no link', async () => {
  const a = ask(100)
  expect(await stateOf()).toEqual({ kind: 'asked', askUids: [a.id], askedAt: 100, link: null })
  saveClaimKey(a.id, askKeys.get(a.id)!)
  expect(await stateOf()).toMatchObject({ link: `https://app.example.com/claim/${a.id}#${askKeys.get(a.id)}` })
})

test("an Ask by anyone but the stand-in's attester is no Ask", async () => {
  const a = ask(100, STRANGER)
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'notFound' })
  await claims.endAsOwner(standIn)
  expect(calls).toEqual([])
})

test('a claimed stand-in', async () => {
  const [older, newer] = [ask(100), ask(200)]
  const c = await claim(older, 300)
  expect(await stateOf()).toEqual({
    kind: 'claimed',
    identityUid: identity,
    claimUid: c.id,
    claimedAt: 300,
    own: false,
    askUids: [newer.id, older.id],
  })
})

test('a stand-in given back says by whom', async () => {
  const a = ask(100)
  const c = await claim(a, 200)
  revoke(c, 300)
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: { identityUid: identity, at: 300 } })
  revoke(a, 400)
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
})

test('a claim the owner ended leaves nothing to say', async () => {
  const a = ask(100)
  await claim(a, 200)
  revoke(a, 300)
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
})

test('a read that fails rejects', async () => {
  const a = ask(100)
  readFails = true
  await expect(claims.readStandInClaims([standIn])).rejects.toThrow('indexer down')
  await expect(claims.readClaimLink(a.id)).rejects.toThrow('indexer down')
})

test('ending a claim revokes every live Ask, the claimed one last', async () => {
  const [claimed, spare] = [ask(200), ask(100)]
  revoke(ask(50), 60)
  await claim(claimed, 300)
  await claims.endAsOwner(standIn)
  expect(did()).toEqual([
    ['revokeClaimAsk', spare.id],
    ['revokeClaimAsk', claimed.id],
  ])
})

test('a failure partway through ending leaves the live claim', async () => {
  const [claimed, spare] = [ask(200), ask(100)]
  await claim(claimed, 300)
  revokeFails = spare.id
  await expect(claims.endAsOwner(standIn)).rejects.toThrow('rejected')
  expect(calls).toEqual([])
})

const ownClaim = (at: number): Row => {
  const c = row({ schemaId: eas.CLAIM_SCHEMA_UID, attester: OWNER, refUID: standIn, timeCreated: at }, { identity, key_signature: '0x' })
  live.set(standIn, { identityUid: identity, claimUid: c.id, askUid: null, timeCreated: at })
  return c
}

test('ending an own claim revokes any Ask, then the Claim', async () => {
  const a = ask(100)
  const c = ownClaim(200)
  expect(await stateOf()).toMatchObject({ kind: 'claimed', own: true })
  await claims.endAsOwner(standIn)
  expect(did()).toEqual([
    ['revokeClaimAsk', a.id],
    ['revokeClaim', c.id],
  ])
})

test('an own claim under a newer one ends with it', async () => {
  const own = ownClaim(100)
  const a = ask(200)
  await claim(a, 300)
  await claims.endAsOwner(standIn)
  expect(did()).toEqual([
    ['revokeClaim', own.id],
    ['revokeClaimAsk', a.id],
  ])
})

test('asking again revokes the old Asks first', async () => {
  const [a, b] = [ask(100), ask(200)]
  const { askUid, link } = await claims.askToClaim(standIn)
  expect(calls.map((c) => c.name)).toEqual(['revokeClaimAsk', 'revokeClaimAsk', 'attestClaimAsk'])
  expect(new Set(calls.slice(0, 2).map((c) => c.uid))).toEqual(new Set([a.id, b.id]))
  expect(askUid).toBe(askAnswer.uid)
  expect(link).toBe(`https://app.example.com/claim/${askUid}#${askAnswer.askKey}`)
})

test('asking never ends a claim that landed since the page was read', async () => {
  await claim(ask(100), 200)
  await expect(claims.askToClaim(standIn)).rejects.toThrow('claimed')
  await expect(claims.claimForOwnIdentity(standIn, identity)).rejects.toThrow('claimed')
  expect(calls).toEqual([])
})

test('cancelling an ask never ends a claim that landed since the page was read', async () => {
  const a = ask(100)
  await claim(a, 200)
  await expect(claims.cancelAsk(standIn)).rejects.toThrow('claimed')
  expect(calls).toEqual([])
  const other = ask(50)
  live.clear()
  revoke(a, 300)
  await claims.cancelAsk(standIn)
  expect(did()).toEqual([['revokeClaimAsk', other.id]])
})

test('the key is saved before anything else can fail', async () => {
  // Building the link reads where the app runs; make that throw once the Ask is in.
  Object.defineProperty(window, 'desktop', { configurable: true, get: () => { throw new Error('gone') } })
  await expect(claims.askToClaim(standIn)).rejects.toThrow('gone')
  Reflect.deleteProperty(window, 'desktop')
  expect(claimKeyFor(askAnswer.uid)).toBe(askAnswer.askKey)
})

test('an Ask the indexer has not listed yet can still be cancelled, once', async () => {
  const { askUid, link } = await claims.askToClaim(standIn)
  expect(await stateOf()).toMatchObject({ kind: 'asked', askUids: [askUid], link })
  await claims.endAsOwner(standIn)
  expect(did().at(-1)).toEqual(['revokeClaimAsk', askUid])
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
  const before = calls.length
  await claims.endAsOwner(standIn)
  expect(calls).toHaveLength(before)
  expect(claimKeyFor(askUid)).toBeNull()
})

test('ending shows at once, though the indexer still has the claim', async () => {
  await claim(ask(100), 200)
  await claims.endAsOwner(standIn)
  expect(await stateOf()).toEqual({ kind: 'none', givenBack: null })
})

test('claiming for an own identity revokes the Asks first', async () => {
  const a = ask(100)
  await claims.claimForOwnIdentity(standIn, identity)
  expect(did()).toEqual([
    ['revokeClaimAsk', a.id],
    ['attestClaim', standIn],
  ])
  expect(calls[1]!.identityUid).toBe(identity)
  expect(calls[1]).not.toHaveProperty('askUid')
})

test('every write passes the managed account', async () => {
  ask(100)
  await claims.askToClaim(standIn)
  await claims.endAsOwner(standIn)
  await claims.claimForOwnIdentity(standIn, identity)
  await claims.giveBack(uid())
  expect(new Set(calls.map((c) => c.name))).toEqual(
    new Set(['attestClaimAsk', 'attestClaim', 'revokeClaimAsk', 'revokeClaim']),
  )
  for (const c of calls) expect(c.wallet).toBe(WALLET)
})

const keep = (a: Row) => saveClaimKey(a.id, askKeys.get(a.id)!)

test('an open link', async () => {
  const a = ask(100)
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'noKey', standInUid: standIn })
  saveClaimKey(a.id, generatePrivateKey())
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'noKey', standInUid: standIn })
  keep(a)
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'open', standInUid: standIn, ownerAddress: OWNER })
  expect(await claims.readClaimLink(uid())).toEqual({ kind: 'notFound' })
  expect(await claims.readClaimLink('nonsense')).toEqual({ kind: 'notFound' })
})

test("a keyless Claim doesn't spend the link", async () => {
  const a = ask(100)
  keep(a)
  await claim(a, 200, { signed: false })
  expect(await claims.readClaimLink(a.id)).toMatchObject({ kind: 'open' })
  expect(await stateOf()).toMatchObject({ kind: 'asked' })
})

test('a revoked Ask is cancelled, a spent one used', async () => {
  const a = ask(100)
  revoke(a, 200)
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'cancelled', standInUid: standIn })
  const b = ask(300)
  keep(b)
  // The claimer unpublished the identity, or a newer claim replaced theirs.
  const c = await claim(b, 400, { isLive: false })
  expect(await claims.readClaimLink(b.id)).toEqual({ kind: 'used', standInUid: standIn, claimUid: c.id, attester: JANE })
  // Claimed through another Ask or none: who used what isn't known here.
  live.set(standIn, { identityUid: identity, claimUid: uid(), askUid: null, timeCreated: 600 })
  const d = ask(500)
  keep(d)
  expect(await claims.readClaimLink(d.id)).toEqual({ kind: 'used', standInUid: standIn })
})

test('a stand-in that was unpublished has no link to answer', async () => {
  const a = ask(100)
  keep(a)
  seeds.delete(standIn)
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'cancelled', standInUid: standIn })
})

test('a live claim names its attester, with or without the key', async () => {
  const a = ask(100)
  const c = await claim(a, 200)
  expect(await claims.readClaimLink(a.id)).toEqual({
    kind: 'claimed',
    standInUid: standIn,
    identityUid: identity,
    claimUid: c.id,
    attester: JANE,
  })
})

test('a claim the owner ended is ended, one given back is givenBack', async () => {
  const a = ask(100)
  await claim(a, 200)
  revoke(a, 300)
  expect(await claims.readClaimLink(a.id)).toEqual({ kind: 'ended', standInUid: standIn, attester: JANE })
  const b = ask(400)
  const c = await claim(b, 500)
  revoke(c, 600)
  const givenBack = { kind: 'givenBack', standInUid: standIn, attester: JANE } as const
  expect(await claims.readClaimLink(b.id)).toEqual(givenBack)
  // The owner asks again, which revokes the old Ask: still theirs, not the owner's, to have ended.
  revoke(b, 700)
  expect(await claims.readClaimLink(b.id)).toEqual(givenBack)
})
