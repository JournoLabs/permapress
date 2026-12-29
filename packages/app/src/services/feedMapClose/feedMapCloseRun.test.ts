import { beforeEach, describe, expect, test } from 'bun:test'
import { createLockTable, createRuns, type RunView } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { crashMatrix, EffectLedger } from 'durable-runs/testing'
import {
  confirmRunOf,
  createFeedMapCloseRun,
  feedMapCardRun,
  type FeedMapCloseDeps,
  type FeedMapCloseInput,
} from './feedMapCloseRun'
import { reconcilePublish, type PublishState } from './feedMapRunShared'

const publication = { kind: 'publication' as const, name: 'The Paper', seedLocalId: 'pub-local' }
const author = { kind: 'identity' as const, name: 'Ada', seedLocalId: 'ada-local' }

const INPUT: FeedMapCloseInput = {
  intent: 'turnOn',
  records: [publication, author],
  mappings: [{ propertyName: 'title', sourceId: 'title', resolve: 'field' } as never],
  publicationSeedUid: '',
  publicationNamed: true,
  publicationName: 'The Paper',
  unassignedAuthor: { mode: 'hold' } as never,
  publishWhen: {} as never,
  feedUrl: 'https://example.com/feed',
  pipelineId: null,
  draftId: 'draft-1',
  walletLower: '0xabc',
  support: false,
  confirm: null,
}

const SECRET = 'token-from-the-session'

/** A fake world: publishes land in the ledger, and a create finds its key, as the API does. */
function world(ledger: EffectLedger, over: Partial<FeedMapCloseDeps> = {}): FeedMapCloseDeps {
  const pipelines = new Map<string, number>()
  return {
    publishState: async (record) =>
      ledger.happened(`publish:${record.seedLocalId}`)
        ? { seedUid: `uid-${record.seedLocalId}`, process: 'completed' }
        : { process: 'none' },
    publishRecord: async (record) => {
      ledger.hit(`publish:${record.seedLocalId}`, record.seedLocalId)
      return { seedUid: `uid-${record.seedLocalId}` }
    },
    enroll: async (token) => {
      expect(token).toBe(SECRET)
      ledger.hit('enroll', 'grant')
    },
    savePipeline: async (_token, input) => {
      if (!pipelines.has(input.draftId)) {
        pipelines.set(input.draftId, 7)
        ledger.hit('pipeline', input.draftId)
      }
      return { id: 7 } as never
    },
    clearDraft: () => {},
    retryPublish: () => {},
    restoreGaveUp: () => false,
    sleep: async () => {},
    ...over,
  }
}

const resources = { seed: () => true, session: () => SECRET, wallet: () => ({ address: '0xabc' }) }

function engine(deps: FeedMapCloseDeps, overrides: Partial<Parameters<typeof createRuns>[0]> = {}) {
  return createRuns({
    store: memoryStore(),
    definitions: [createFeedMapCloseRun(deps)],
    resources,
    bus: null,
    locks: createLockTable().locksFor('tab'),
    ...overrides,
  })
}

describe('the feed map closing write', () => {
  test('publishes each record, enrolls and saves, once, in order', async () => {
    const ledger = new EffectLedger()
    const order: string[] = []
    const deps = world(ledger)
    const runs = engine({
      ...deps,
      publishRecord: (record, account, publicationSeedUid) => {
        order.push(record.seedLocalId)
        return deps.publishRecord(record, account, publicationSeedUid)
      },
      enroll: async (token) => {
        order.push('enroll')
        await deps.enroll(token)
      },
      savePipeline: (token, input, write) => {
        order.push('pipeline')
        expect(write.publicationSeedUid).toBe('uid-pub-local')
        return deps.savePipeline(token, input, write)
      },
    })
    const { id } = await runs.start('feed-map-close', INPUT)
    const end = await runs.wait(id, { ended: true })
    expect(end.status).toBe('completed')
    expect(order).toEqual(['pub-local', 'ada-local', 'enroll', 'pipeline'])
    expect(JSON.stringify(await runs.get(id))).not.toContain(SECRET)
    runs.close()
  })

  test('a crash at any write ends in one pipeline and no record published twice', async () => {
    const cases = await crashMatrix<FeedMapCloseInput>({
      definition: (ledger) => createFeedMapCloseRun(world(ledger)),
      input: INPUT,
      resources,
      exactlyOnce: ['publish:pub-local', 'publish:ada-local', 'pipeline'],
    })
    expect(cases.length).toBeGreaterThanOrEqual(20)
  })

  test('a stand-in is published for the title this run published, whatever the run was stopped at', async () => {
    const standIn = { ...author, standIn: true }
    const keepers: unknown[] = []
    const cases = await crashMatrix<FeedMapCloseInput>({
      definition: (ledger) => {
        const deps = world(ledger)
        return createFeedMapCloseRun({
          ...deps,
          publishRecord: (record, account, publicationSeedUid) => {
            if (record.standIn) keepers.push(publicationSeedUid)
            return deps.publishRecord(record, account, publicationSeedUid)
          },
        })
      },
      input: { ...INPUT, records: [publication, standIn] },
      resources,
      exactlyOnce: ['publish:pub-local', 'publish:ada-local', 'pipeline'],
    })
    expect(keepers.length).toBeGreaterThanOrEqual(cases.length)
    expect(new Set(keepers)).toEqual(new Set(['uid-pub-local']))
  })

  test('with no wallet it waits, and carries on when one connects', async () => {
    const ledger = new EffectLedger()
    let wallet: { address: string } | null = null
    const runs = engine(world(ledger), { resources: { ...resources, wallet: () => wallet } })
    const { id } = await runs.start('feed-map-close', INPUT)
    expect((await runs.wait(id)).waitingFor).toBe('wallet')
    expect(ledger.steps()).toEqual([])
    wallet = { address: '0xabc' }
    await runs.settled()
    await runs.nudge('wallet')
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    runs.close()
  })

  test('support needs no wallet to save a published map, and never enrolls', async () => {
    const ledger = new EffectLedger()
    const runs = engine(world(ledger), { resources: { ...resources, wallet: () => null } })
    const { id } = await runs.start('feed-map-close', {
      ...INPUT,
      records: [{ ...publication, seedUid: 'uid-pub' }],
      support: true,
    })
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    expect(ledger.happened('enroll')).toBe(false)
    runs.close()
  })

  test('a failed publish stops the run, and Try again carries on past the records that landed', async () => {
    const ledger = new EffectLedger()
    const deps = world(ledger)
    let broken = true
    const runs = engine({
      ...deps,
      publishRecord: async (record, account, publicationSeedUid) => {
        if (record.seedLocalId === 'ada-local' && broken) throw new Error('out of gas')
        return deps.publishRecord(record, account, publicationSeedUid)
      },
    })
    const { id } = await runs.start('feed-map-close', INPUT)
    const failed = await runs.wait(id, { ended: true })
    expect(failed.status).toBe('failed')
    expect(failed.failedStep).toBe('publish:ada-local')
    broken = false
    await runs.settled()
    await runs.retry(id)
    await runs.settled()
    expect((await runs.get(id))?.run.status).toBe('completed')
    expect(ledger.count('publish:pub-local')).toBe(1)
    runs.close()
  })
})

describe('reconciling a record’s publish', () => {
  let retries = 0
  let gaveUp = false
  beforeEach(() => {
    retries = 0
    gaveUp = false
  })
  const answer = (states: PublishState[]) => {
    let call = 0
    return reconcilePublish(publication, {
      publishState: async () => states[Math.min(call++, states.length - 1)]!,
      retryPublish: () => {
        retries += 1
      },
      restoreGaveUp: () => gaveUp,
      sleep: async () => {},
    })
  }

  test('a stored uid has happened', async () => {
    expect(await answer([{ seedUid: 'uid', process: 'completed' }])).toEqual({
      happened: true,
      result: { seedUid: 'uid' },
    })
  })

  test('nothing started hasn’t', async () => {
    expect(await answer([{ process: 'none' }])).toEqual({ happened: false })
  })

  test('waits out a live publish, however it ends', async () => {
    expect((await answer([{ process: 'live' }, { process: 'live' }, { seedUid: 'uid', process: 'completed' }])).happened).toBe(true)
    expect((await answer([{ process: 'live' }, { process: 'none' }])).happened).toBe(false)
  })

  test('a publish waiting for Retry may have landed, so it isn’t repeated', async () => {
    expect(await answer([{ process: 'waitingForRetry' }])).toEqual({ happened: 'unknown' })
    expect(retries).toBe(1)
  })

  test('one Retry can settle a publish waiting for it', async () => {
    expect(await answer([{ process: 'waitingForRetry' }, { seedUid: 'uid', process: 'completed' }])).toEqual({
      happened: true,
      result: { seedUid: 'uid' },
    })
    expect(retries).toBe(1)
  })

  test('a live row whose restore gave up isn’t waited out', async () => {
    gaveUp = true
    expect(await answer([{ process: 'live' }, { seedUid: 'uid', process: 'completed' }])).toEqual({ happened: 'unknown' })
  })

  test('a publish that never settles isn’t repeated either', async () => {
    expect(await answer([{ process: 'live' }])).toEqual({ happened: 'unknown' })
    expect(await answer([{ process: 'completed' }])).toEqual({ happened: 'unknown' })
  })
})

describe('what the confirm shows', () => {
  const row = (over: Partial<RunView>): RunView =>
    ({ id: 'r', kind: 'feed-map-close', status: 'running', input: INPUT, ...over }) as RunView
  const show = (over: Partial<RunView>) =>
    confirmRunOf({ run: row(over), steps: [], hidden: false, publishStepIndex: 2, closingStepIndex: 5 })

  test('names the record publishing', () => {
    const run = show({ currentStep: { key: 'publish:ada-local', attempt: 1, startedAt: 1 } })
    expect(run.state).toBe('running')
    expect(run.progress).toEqual({ index: 2, total: 2, record: author })
    expect(run.closing).toBe(false)
  })

  test('a failed closing write is past the publish steps', () => {
    const run = show({ status: 'failed', failedStep: 'pipeline', error: { name: 'Error', message: 'No' } })
    expect(run).toMatchObject({ state: 'failed', closing: true, failedStep: 5, error: 'No', hidden: false })
  })

  test('a run waiting on a wallet says so and stays live', () => {
    const run = show({ status: 'waiting', waitingFor: 'wallet' })
    expect(run.state).toBe('running')
    expect(run.waitingOn).toContain('account')
  })

  // As the engine parks it: no current or failed step, only the journal's unfinished one.
  const unknownPublish: Partial<RunView> = {
    status: 'waiting',
    waitingFor: 'answer',
    currentStep: null,
    steps: [{ key: 'publish:pub-local', status: 'started', attempt: 1, startedAt: 1 }],
  }

  test('an unknown publish says it wasn’t sent again', () => {
    const run = show(unknownPublish)
    expect(run.state).toBe('failed')
    expect(run.error).toContain('The Paper may already be published')
  })

  test('the card names the record an unknown publish was for', () => {
    expect(feedMapCardRun(row(unknownPublish), 0)?.line).toBe(
      'Couldn’t tell whether The Paper published. Open it to check.',
    )
  })
})
