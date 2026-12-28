import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { encodeMultiPublish, waitForPublishActor } from '@seedprotocol/publish'
import { chainGas } from './chainGas'
import { startPublishHarness, type PublishHarness } from './publishHarness'
import { startPublish } from '~/helpers/startPublish'

const SETUP_TIMEOUT_MS = 60_000
const PUBLISH_TIMEOUT_MS = 60_000

let h: PublishHarness

async function publish(item: Awaited<ReturnType<PublishHarness['createDraft']>>) {
  const started = await startPublish(item, h.account, () => h.getAddress())
  if (started.outcome !== 'started') throw new Error(`publish refused: ${started.refusal} ${started.detail ?? ''}`)
  await waitForPublishActor(started.publish, item.seedLocalId)
}

describe('publishHarness', () => {
  beforeAll(async () => {
    h = await startPublishHarness()
  }, SETUP_TIMEOUT_MS)

  afterAll(async () => {
    await h?.stop()
  })

  test(
    'publishes one small Identity draft end to end',
    async () => {
      const identity = await h.createDraft('Identity', { name: 'Harness Identity' })
      expect(identity.seedUid).toBeFalsy()

      await publish(identity)

      expect(h.sends.length).toBe(1)
      expect(h.sends[0]!.gas).toBeLessThan(16_000_000n)
      expect(h.sends[0]!.seeds).toBe(1)
      expect(h.uploads).toBe(0)
      const reloaded = await h.reload(identity)
      expect(reloaded.seedUid).toMatch(/^0x[0-9a-f]{64}$/)
    },
    PUBLISH_TIMEOUT_MS,
  )

  test(
    'publishes a Post with its body and a draft author in one send',
    async () => {
      const author = await h.createDraft('Identity', { name: 'Harness Author' })
      const post = await h.createDraft('Post', {
        title: 'Harness Post',
        html: '<p>Body text for the upload endpoint.</p>',
        authors: [author.seedLocalId],
      })
      const before = { sends: h.sends.length, uploads: h.uploads }

      await publish(post)

      expect(h.sends.length).toBe(before.sends + 1)
      const sent = h.sends[before.sends]!
      // The Post, its author and the body's Html storage seed.
      expect(sent.seeds).toBe(3)
      expect(sent.reverted).toBe(false)
      expect(h.uploads).toBeGreaterThan(before.uploads)
      expect((await h.reload(post)).seedUid).toMatch(/^0x[0-9a-f]{64}$/)
      expect((await h.reload(author)).seedUid).toMatch(/^0x[0-9a-f]{64}$/)
    },
    PUBLISH_TIMEOUT_MS,
  )

  // Seed does this on a 45 s timer, so in any other test it runs only when the machine is slow. A
  // request it makes off loopback fails this test; one the harness doesn't handle fails stop().
  test(
    'follows an upload to Arweave without leaving the stand-ins',
    async () => {
      const post = await h.createDraft('Post', { title: 'Followed Post', html: '<p>Body text to follow.</p>' })
      await publish(post)

      await h.followUploads()
    },
    PUBLISH_TIMEOUT_MS,
  )

  test(
    'failSend makes that send revert once and the publish fail',
    async () => {
      const identity = await h.createDraft('Identity', { name: 'Reverted Identity' })
      const before = h.sends.length
      h.failSend(before)

      await expect(publish(identity)).rejects.toThrow()

      expect(h.sends.length).toBe(before + 1)
      expect(h.sends[before]!.reverted).toBe(true)
      expect((await h.reload(identity)).seedUid).toBeFalsy()
    },
    PUBLISH_TIMEOUT_MS,
  )
})

// Seed starts a new follow-up timer for each client, so a later harness must not fire the first one's.
describe('a second publishHarness in the process', () => {
  beforeAll(async () => {
    h = await startPublishHarness()
  }, SETUP_TIMEOUT_MS)

  afterAll(async () => {
    await h?.stop()
  })

  test(
    'follows its own upload',
    async () => {
      const post = await h.createDraft('Post', { title: 'Second Followed Post', html: '<p>More text to follow.</p>' })
      await publish(post)

      await h.followUploads()
    },
    PUBLISH_TIMEOUT_MS,
  )
})

describe('publishHarness with a small block gas limit', () => {
  beforeAll(async () => {
    h = await startPublishHarness({ blockGasLimit: 300_000n })
  }, SETUP_TIMEOUT_MS)

  afterAll(async () => {
    await h?.stop()
  })

  test(
    'Seed refuses a publish over the block gas limit before sending it',
    async () => {
      const identity = await h.createDraft('Identity', { name: 'Too Large For This Chain' })

      await expect(publish(identity)).rejects.toThrow(/too large for one transaction \(its estimate is over 300000 gas\)/)

      expect(h.sends.length).toBe(0)
    },
    PUBLISH_TIMEOUT_MS,
  )
})

describe('chainGas', () => {
  const zero = `0x${'0'.repeat(64)}` as const
  const schema = `0x${'ab'.repeat(32)}` as const
  const request = (localId: string, values: `0x${string}`[]) => ({
    localId,
    seedUid: zero,
    seedSchemaUid: schema,
    versionUid: zero,
    versionSchemaUid: schema,
    seedIsRevocable: true,
    listOfAttestations: values.map((data) => ({
      schema,
      data: [{ recipient: `0x${'0'.repeat(40)}` as const, expirationTime: 0n, revocable: true, refUID: zero, data, value: 0n }],
    })),
    propertiesToUpdate: [],
  })

  test('prices a multiPublish from its calldata', () => {
    const { data } = encodeMultiPublish(`0x${'11'.repeat(20)}`, [request('a', ['0x01', '0x0203']), request('b', [])])
    const priced = chainGas(data)
    expect(priced.seeds).toBe(2)
    // Two new seed+version pairs and two property attestations.
    expect(priced.attestations).toBe(2)
    const calldataBytes = BigInt((data.length - 2) / 2)
    expect(priced.gas).toBe(21_000n + 16n * calldataBytes + 2n * 430_000n + 2n * 130_000n + 710n * 3n)
  })

  test('prices a version created on an existing seed as a whole pair', () => {
    const existing = { ...request('a', ['0x01']), seedUid: schema }
    const { data } = encodeMultiPublish(`0x${'11'.repeat(20)}`, [existing])
    const priced = chainGas(data)
    expect(priced.seeds).toBe(0)
    const calldataBytes = BigInt((data.length - 2) / 2)
    expect(priced.gas).toBe(21_000n + 16n * calldataBytes + 430_000n + 130_000n + 710n)
  })

  test('refuses calldata that is not a multiPublish', () => {
    expect(() => chainGas('0x12345678')).toThrow()
  })
})
