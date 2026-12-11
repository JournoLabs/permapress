import { describe, expect, test } from 'bun:test'
import type { ActorRef } from 'xstate'
import { waitForPublishSeedUid } from './startFeedMapRecordPublish'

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

  test('returns the uid once the publish succeeds', async () => {
    const publish = fakePublish('success')
    await expect(
      waitForPublishSeedUid({ publish, seedLocalId: 'local-1', name: 'The Ledger', getSeedUid: () => ' 0xabc ' }),
    ).resolves.toEqual({ seedUid: '0xabc' })
  })
})
