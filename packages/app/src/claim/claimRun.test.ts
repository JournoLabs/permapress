// The contributor's run (0348): publish an identity, claim, and see the claim on the network.
import { describe, expect, test } from 'bun:test'
import { createLockTable, createRuns, type RunRow } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { crashMatrix, EffectLedger } from 'durable-runs/testing'
import {
  claimCardRun,
  createStandInClaimRun,
  MISSING_KEY,
  STAND_IN_CLAIM_KIND,
  type ClaimRunDeps,
  type ClaimRunInput,
} from './claimRun'
import type { ClaimLinkState } from './standInClaims'

const KEY = `0x${'17'.repeat(32)}`
const ME = `0x${'0b'.repeat(20)}`
const STRANGER = `0x${'0c'.repeat(20)}`
const standInUid = '0xstandin'
const IDENTITY = 'uid-jane-local'

const INPUT: ClaimRunInput = {
  askUid: '0xask',
  standInUid,
  standInName: 'Jane Doe',
  publicationName: 'Saltline Press',
  identity: { name: 'Jane D.', seedLocalId: 'jane-local' },
}

const claimedBy = (attester: string, identityUid: string): ClaimLinkState => ({
  kind: 'claimed',
  standInUid,
  identityUid,
  claimUid: '0xclaim',
  attester,
})
const OPEN: ClaimLinkState = { kind: 'open', standInUid, ownerAddress: STRANGER }

type World = ClaimRunDeps & { key: string | null }

/** A fake world: the publish and the Claim land in the ledger, and the reads follow from it. */
function world(ledger: EffectLedger, over: Partial<World> = {}): World {
  const deps: World = {
    key: KEY,
    publishState: async (record) =>
      ledger.happened(`publish:${record.seedLocalId}`)
        ? { seedUid: `uid-${record.seedLocalId}`, process: 'completed' }
        : { process: 'none' },
    publishRecord: async (record) => {
      ledger.hit(`publish:${record.seedLocalId}`, record.seedLocalId)
      return { seedUid: `uid-${record.seedLocalId}` }
    },
    retryPublish: () => {},
    restoreGaveUp: () => false,
    sleep: async () => {},
    myAddress: async () => ME,
    readLink: async () =>
      ledger.happened('claim')
        ? claimedBy(ME, ledger.keys('claim')[0]!)
        : deps.key
          ? OPEN
          : { kind: 'noKey', standInUid },
    liveClaimer: async () => ledger.keys('claim')[0] ?? null,
    keyFor: () => deps.key as never,
    forgetKey: () => void (deps.key = null),
    attest: async ({ askKey, identityUid }) => {
      expect(askKey as string).toBe(KEY)
      ledger.hit('claim', identityUid)
    },
    ...over,
  }
  return deps
}

const resources = { seed: () => true, wallet: () => ({ address: '0xabc' }) }

function engine(deps: ClaimRunDeps) {
  return createRuns({
    store: memoryStore(),
    definitions: [createStandInClaimRun(deps)],
    resources,
    bus: null,
    locks: createLockTable().locksFor('tab'),
  })
}

async function finish(deps: ClaimRunDeps, input: ClaimRunInput = INPUT) {
  const runs = engine(deps)
  const { id } = await runs.start(STAND_IN_CLAIM_KIND, input)
  const end = await runs.wait(id, { ended: true })
  return { runs, id, end, all: await runs.get(id) }
}

describe('claiming a byline', () => {
  test('a crash at any step publishes one identity and ends with one live claim', async () => {
    const worlds: World[] = []
    const cases = await crashMatrix<ClaimRunInput>({
      definition: (ledger) => {
        const w = world(ledger)
        worlds.push(w)
        return createStandInClaimRun(w)
      },
      input: INPUT,
      resources,
      exactlyOnce: ['publish:jane-local', 'claim'],
    })
    expect(cases.length).toBeGreaterThanOrEqual(8)
    for (const w of worlds) expect(await w.liveClaimer(standInUid)).toBe(IDENTITY)
  })

  test('the key is forgotten once the claim shows', async () => {
    const deps = world(new EffectLedger())
    const { all, end } = await finish(deps)
    expect(end.status).toBe('completed')
    expect(all?.run.output).toEqual({ outcome: 'claimed', identityUid: IDENTITY })
    expect(deps.key).toBeNull()
  })

  test("a published identity isn't published again", async () => {
    const ledger = new EffectLedger()
    const { end } = await finish(world(ledger), { ...INPUT, identity: { name: 'Jane D.', seedUid: '0xjane' } })
    expect(end.status).toBe('completed')
    expect(ledger.steps()).toEqual(['claim'])
    expect(ledger.keys('claim')).toEqual(['0xjane'])
  })

  test('someone else got there first', async () => {
    // Their Claim landed while ours was on its way.
    const { all } = await finish(world(new EffectLedger(), { liveClaimer: async () => '0xsomeone' }))
    expect(all?.run.output).toEqual({ outcome: 'usedBySomeoneElse', identityUid: IDENTITY })
  })

  test('a link someone used while the identity published is not paid for', async () => {
    for (const state of [claimedBy(STRANGER, '0xsomeone'), { kind: 'used', standInUid } as ClaimLinkState]) {
      const ledger = new EffectLedger()
      const { all } = await finish(world(ledger, { readLink: async () => state }))
      expect(all?.run.output).toEqual({ outcome: 'usedBySomeoneElse', identityUid: IDENTITY })
      expect(ledger.happened('claim')).toBe(false)
    }
  })

  test('a claim of mine that no longer shows is not someone else’s', async () => {
    const ledger = new EffectLedger()
    const used: ClaimLinkState = { kind: 'used', standInUid, claimUid: '0xclaim', attester: ME }
    const { all } = await finish(world(ledger, { readLink: async () => used, liveClaimer: async () => IDENTITY }))
    expect(all?.run.output).toEqual({ outcome: 'claimed', identityUid: IDENTITY })
    expect(ledger.happened('claim')).toBe(false)
  })

  test('an ask cancelled meanwhile fails, and says who cancelled it', async () => {
    const { end } = await finish(world(new EffectLedger(), { readLink: async () => ({ kind: 'cancelled', standInUid }) }))
    expect(end.status).toBe('failed')
    expect(end.error?.message).toBe('Saltline Press cancelled this ask.')
  })

  test('the key is never in the journal', async () => {
    const quiet = await finish(world(new EffectLedger()))
    expect(JSON.stringify(quiet.all)).not.toContain(KEY)
    // Nor in what a failed send says.
    const failed = await finish(
      world(new EffectLedger(), {
        attest: async ({ askKey }) => {
          throw new Error(`bad request: ${askKey} and ${askKey.slice(2)}`)
        },
      }),
    )
    expect(failed.end.status).toBe('failed')
    expect(JSON.stringify(failed.all)).not.toContain(KEY.slice(2))
  })

  test('a key that is gone fails with a sentence', async () => {
    const { end } = await finish(world(new EffectLedger(), { key: null }))
    expect(end.status).toBe('failed')
    expect(end.error?.message).toBe(MISSING_KEY)
    expect(MISSING_KEY).toBe('This link is missing its last part. Ask for it again.')
  })

  test('Try again after a failed claim publishes nothing again', async () => {
    const ledger = new EffectLedger()
    const deps = world(ledger)
    const { attest } = deps
    let broken = true
    deps.attest = async (input) => {
      if (broken) throw new Error('rejected')
      return attest(input)
    }
    const { runs, id, end } = await finish(deps)
    expect(end).toMatchObject({ status: 'failed', failedStep: 'claim' })
    broken = false
    await runs.settled()
    await runs.retry(id)
    await runs.settled()
    expect((await runs.get(id))?.run.status).toBe('completed')
    expect(ledger.count('publish:jane-local')).toBe(1)
    expect(ledger.count('claim')).toBe(1)
  })

  test('a claim the network never shows fails, and claims nothing twice on Try again', async () => {
    const ledger = new EffectLedger()
    const deps = world(ledger)
    const { liveClaimer } = deps
    deps.liveClaimer = async () => null
    const { runs, id, end } = await finish(deps)
    expect(end).toMatchObject({ status: 'failed', failedStep: 'confirm' })
    expect(deps.key).toBe(KEY)
    deps.liveClaimer = liveClaimer
    await runs.settled()
    await runs.retry(id)
    await runs.settled()
    expect((await runs.get(id))?.run.status).toBe('completed')
    expect(ledger.count('claim')).toBe(1)
  })
})

test('All runs names the byline and opens the link', () => {
  const row = (over: Partial<RunRow>) =>
    ({ id: 'r', status: 'running', input: INPUT, createdAt: 1, updatedAt: 2, ...over }) as RunRow
  const live = claimCardRun(row({ currentStep: { key: 'claim', attempt: 1, startedAt: 1 } }), 0)
  expect(live).toMatchObject({ name: 'Jane Doe', href: '/claim/0xask', phase: 'live', step: 'Recording the claim' })
  expect(claimCardRun(row({ status: 'completed', output: { outcome: 'claimed' } }), 0)).toMatchObject({
    phase: 'done',
    line: 'Claimed as Jane D.',
  })
  expect(claimCardRun(row({ status: 'completed', output: { outcome: 'usedBySomeoneElse' } }), 0)).toMatchObject({
    phase: 'failed',
    line: 'Someone else used this link first',
  })
  expect(claimCardRun(row({ status: 'failed', failedStep: 'claim' }), 0)).toMatchObject({
    phase: 'failed',
    line: 'Couldn’t record the claim',
  })
})
