import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { Item } from '@seedprotocol/sdk'
import type { ActorRef } from 'xstate'

function fakeActor(value = 'success', error?: unknown): ActorRef<any, any> {
  const snapshot = { value, status: 'active', context: { error } }
  return {
    getSnapshot: () => snapshot,
    subscribe: () => ({ unsubscribe() {} }),
  } as unknown as ActorRef<any, any>
}

const fakeItem = (seedLocalId: string, modelName = 'PortfolioSection') =>
  ({ seedLocalId, modelName }) as unknown as Item<any>

const calls: string[] = []
/** Each item's start refusal, by seedLocalId; started when absent. */
let refusals: Record<string, 'attempt_open' | 'in_progress' | 'stopped'> = {}
/** A started run that ends in this state, by seedLocalId; success when absent. */
let endStates: Record<string, string> = {}
/** What the failed run's error was caused by, as Seed wraps it. */
let failureCause: Error | undefined

const realPublish = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...realPublish,
  waitForPublishActor: async (actor: ActorRef<any, any>) => {
    const { value } = actor.getSnapshot() as { value: string }
    if (value !== 'success') throw new Error(`Publish of f1 failed at authorizing: ${value}`, { cause: failureCause })
  },
  PublishManager: {
    ...realPublish.PublishManager,
    stopPublish: (seedLocalId: string) => calls.push(`stop:${seedLocalId}`),
  },
}))
mock.module('~/helpers/startPublish', () => ({
  startPublish: async (item: Item<any>, _account: unknown, _address: unknown, options: { publishMode: string }) => {
    calls.push(`start:${item.seedLocalId}:${options.publishMode}`)
    const refusal = refusals[item.seedLocalId]
    if (refusal) return { outcome: 'refused', refusal }
    return { outcome: 'started', publish: fakeActor(endStates[item.seedLocalId] ?? 'success') }
  },
}))

const { runPublish, publishFirstFailed, UNSETTLED_FIRST, FIRST_RETRACTION_FAILED, FIRST_IN_PROGRESS, FIRST_STOPPED } =
  await import('./runPublish')

describe('runPublish', () => {
  beforeEach(() => {
    calls.length = 0
    refusals = {}
    endStates = {}
    failureCause = undefined
  })

  const params = (extra: Partial<Parameters<typeof runPublish>[0]> = {}) => ({
    item: fakeItem('root', 'Portfolio'),
    publishMode: 'new_version' as const,
    session: null,
    getAddressForPublish: async () => '0xabc',
    ...extra,
  })

  test('one run for the item, in the mode chosen: Seed splits a large graph inside it', async () => {
    const result = await runPublish(params())
    expect(result.outcome).toBe('started')
    expect(calls).toEqual(['start:root:new_version'])
  })

  test('no address refuses before anything runs', async () => {
    const result = await runPublish(params({ getAddressForPublish: async () => null }))
    expect(result).toEqual({ outcome: 'refused', refusal: 'no_address' })
    expect(calls).toEqual([])
  })

  test('beforePublish runs first, and a throw stops the Publish', async () => {
    const ok = await runPublish(params({ beforePublish: async () => void calls.push('before') }))
    expect(ok.outcome).toBe('started')
    expect(calls).toEqual(['before', 'start:root:new_version'])
    calls.length = 0
    const failed = await runPublish(
      params({
        beforePublish: async () => {
          throw new Error('archive build failed')
        },
      }),
    )
    expect(failed).toEqual({ outcome: 'failed', detail: 'archive build failed' })
    expect(calls).toEqual([])
  })

  test('each publishFirst item runs as a patch and is waited for, then the item', async () => {
    const result = await runPublish(params({ publishFirst: [fakeItem('f1'), fakeItem('f2')] }))
    expect(result.outcome).toBe('started')
    expect(calls).toEqual(['start:f1:patch', 'start:f2:patch', 'start:root:new_version'])
  })

  test('only the publishFirst items had changes: the item’s run is skipped', async () => {
    const result = await runPublish(
      params({
        publishMode: 'patch',
        publishFirst: [fakeItem('f1')],
        patchGuard: { hasPublishedAnchor: true, ownPendingCount: 0 },
      }),
    )
    expect(result).toEqual({ outcome: 'publishedFirstOnly' })
    expect(calls).toEqual(['start:f1:patch'])
  })

  test('the item’s refusal comes back as it is', async () => {
    refusals = { root: 'attempt_open' }
    const result = await runPublish(params())
    expect(result).toEqual({ outcome: 'refused', refusal: 'attempt_open', detail: undefined })
  })

  describe('a publishFirst run that doesn’t publish stops the Publish', () => {
    test('a failed run, counting the ones before it, and its run is left for Seed to replace', async () => {
      endStates = { f2: 'attestationFailureRecoverable' }
      const later = await runPublish(params({ publishFirst: [fakeItem('f1'), fakeItem('f2'), fakeItem('f3')] }))
      expect(later).toEqual({ outcome: 'failed', detail: publishFirstFailed(1) })
      expect(later).toEqual({
        outcome: 'failed',
        detail: 'Couldn’t publish every edited section and clip first, so this wasn’t published. Try Publish again.',
      })
      // Seed 0.8.3 replaces a parked run on the next Publish; nothing stops it here.
      expect(calls).toEqual(['start:f1:patch', 'start:f2:patch'])

      calls.length = 0
      endStates = { f1: 'failure' }
      const first = await runPublish(params({ publishFirst: [fakeItem('f1')] }))
      expect(first).toEqual({
        outcome: 'failed',
        detail: 'Couldn’t publish the edited sections and clips first, so this wasn’t published. Try Publish again.',
      })
      expect(calls).toEqual(['start:f1:patch'])
    })

    test('the allowance stopping one says why, not to try again', async () => {
      endStates = { f1: 'failure' }
      const words = 'This publish needs 12 MB and you have 4 MB left. Nothing was uploaded.'
      for (const [cause, detail] of [
        [new realPublish.PublishNotAuthorizedError('f1', new Error(words)), words],
        [
          new Error('Batch upload failed: 402'),
          'This publish is larger than what is left of your publishing allowance.',
        ],
      ] as const) {
        failureCause = cause
        expect(await runPublish(params({ publishFirst: [fakeItem('f1')] }))).toEqual({ outcome: 'failed', detail })
      }
    })

    test('already publishing', async () => {
      refusals = { f1: 'in_progress' }
      expect(await runPublish(params({ publishFirst: [fakeItem('f1')] }))).toEqual({
        outcome: 'failed',
        detail: FIRST_IN_PROGRESS,
      })
    })

    test('stopped before it started, and the next one doesn’t start', async () => {
      refusals = { f1: 'stopped' }
      expect(await runPublish(params({ publishFirst: [fakeItem('f1'), fakeItem('f2')] }))).toEqual({
        outcome: 'failed',
        detail: FIRST_STOPPED,
      })
      expect(calls).toEqual(['start:f1:patch'])
    })

    test('an open attempt says to Retry', async () => {
      refusals = { f1: 'attempt_open' }
      expect(await runPublish(params({ publishFirst: [fakeItem('f1')] }))).toEqual({ outcome: 'failed', detail: UNSETTLED_FIRST })
    })

    test('an outcome Seed can’t confirm says to Retry', async () => {
      endStates = { f1: 'attestationOutcomeUnknown' }
      expect(await runPublish(params({ publishFirst: [fakeItem('f1')] }))).toEqual({ outcome: 'failed', detail: UNSETTLED_FIRST })
    })

    test('old values not removed says to Retry', async () => {
      endStates = { f1: 'retractionFailureRecoverable' }
      expect(await runPublish(params({ publishFirst: [fakeItem('f1')] }))).toEqual({
        outcome: 'failed',
        detail: FIRST_RETRACTION_FAILED,
      })
      expect(calls).toEqual(['start:f1:patch'])
    })
  })
})
