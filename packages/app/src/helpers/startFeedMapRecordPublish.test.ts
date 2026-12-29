import { describe, expect, mock, test } from 'bun:test'
import type { ActorRef } from 'xstate'
import type { StartPublishResult } from './startPublish'

let start: (...args: unknown[]) => Promise<StartPublishResult>
const real = await import('./startPublish')
mock.module('~/helpers/startPublish', () => ({ ...real, startPublish: (...args: unknown[]) => start(...args) }))
// A page to leave: Seed stops its publishes on `beforeunload`.
const page = new EventTarget()
Object.assign(globalThis, { window: page })
const { publishRecordAndWait, waitForPublishSeedUid } = await import('./startFeedMapRecordPublish')

function fakePublish(value: string, error?: unknown, status = 'active'): ActorRef<any, any> {
  const snapshot = { value, status, context: { error } }
  return {
    getSnapshot: () => snapshot,
    subscribe: () => ({ unsubscribe() {} }),
  } as unknown as ActorRef<any, any>
}

describe('waitForPublishSeedUid', () => {
  test('ends on a recoverable attestation failure and says the attestation failed', async () => {
    const publish = fakePublish('attestationFailureRecoverable', new Error('execution reverted'))
    await expect(
      waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => null }),
    ).rejects.toThrow(/^The Ledger uploaded, but its attestation failed: /)
  })

  test('ends on failure with the reason', async () => {
    const publish = fakePublish('failure', new Error('upload refused'))
    await expect(
      waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => null }),
    ).rejects.toThrow(/^The Ledger did not publish: /)
  })

  test('ends when the actor is stopped', async () => {
    const publish = fakePublish('uploading', undefined, 'stopped')
    await expect(
      waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => null }),
    ).rejects.toThrow('Publishing The Ledger was stopped before it finished.')
  })

  test('a publish stopped because the page is leaving says nothing, so a durable run carries on after it', async () => {
    const setTimeout = globalThis.setTimeout
    let stayed = () => {}
    globalThis.setTimeout = ((f: () => void) => void (stayed = f)) as never
    let said: unknown
    try {
      page.dispatchEvent(new Event('beforeunload'))
      const publish = fakePublish('uploading', undefined, 'stopped')
      const wait = waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => null })
      wait.catch((err) => (said = err))
      await new Promise((done) => setTimeout(done, 20))
      expect(said).toBeUndefined()
      // The person stayed on the page after all.
      stayed()
      await expect(wait).rejects.toThrow('Publishing The Ledger was stopped before it finished.')
    } finally {
      globalThis.setTimeout = setTimeout
    }
  })

  test('returns the uid once the publish succeeds', async () => {
    const publish = fakePublish('success')
    await expect(
      waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => ' 0xabc ' }),
    ).resolves.toEqual({ seedUid: '0xabc' })
  })

  test('a uid that never arrives is said as that, with no next step', async () => {
    const now = Date.now
    let at = 0
    Date.now = () => (at += 20_000)
    try {
      await expect(
        waitForPublishSeedUid({ publish: fakePublish('success'), seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => null }),
      ).rejects.toThrow(/^The Ledger published, but its uid hasn’t arrived yet\.$/)
    } finally {
      Date.now = now
    }
  })
})

describe('publishRecordAndWait', () => {
  const record = {
    item: { seedLocalId: 'local-1' } as never,
    account: { address: '0xada' } as never,
    name: 'The Ledger',
    getSeedUid: () => '0xabc',
  }

  test('publishes changes from the account it is given, and returns the uid', async () => {
    let address: unknown
    let options: unknown
    start = async (_item, _account, getAddress, opts) => {
      address = await (getAddress as () => Promise<string>)()
      options = opts
      return { outcome: 'started', publish: fakePublish('success') }
    }
    await expect(publishRecordAndWait(record)).resolves.toEqual({ seedUid: '0xabc' })
    expect(address).toBe('0xada')
    expect(options).toEqual({ publishMode: 'patch' })
  })

  test('a publish that doesn’t start throws its sentence', async () => {
    start = async () => ({ outcome: 'refused', refusal: 'in_progress' })
    await expect(publishRecordAndWait(record)).rejects.toThrow('Publish already in progress.')
    start = async () => {
      throw new Error('no wallet')
    }
    await expect(publishRecordAndWait(record)).rejects.toThrow('no wallet')
  })
})
