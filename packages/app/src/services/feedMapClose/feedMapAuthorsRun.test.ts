import { describe, expect, test } from 'bun:test'
import { createLockTable, createRuns, type RunRow } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { crashMatrix, EffectLedger } from 'durable-runs/testing'
import {
  authorsCardRun,
  authorsConfirmRunOf,
  createFeedMapAuthorsRun,
  FEED_MAP_AUTHORS_KIND,
  type FeedMapAuthorsDeps,
  type FeedMapAuthorsInput,
} from './feedMapAuthorsRun'

const ada = { kind: 'identity' as const, name: 'Ada', seedLocalId: 'ada-local' }
const grace = { kind: 'identity' as const, name: 'Grace', seedLocalId: 'grace-local' }

const INPUT: FeedMapAuthorsInput = {
  pipelineId: 7,
  publicationName: 'The Paper',
  records: [ada, grace],
  entries: [
    { value: 'Ada', refs: ['ada-local'] },
    { value: 'Ada and Grace', refs: ['ada-local', 'grace-local', '0xknown'] },
  ],
  before: [],
  held: false,
  release: null,
  confirm: { needsConfirm: true, title: 'Publish 2 records…', body: [], confirmLabel: 'Publish 2', records: [ada, grace] },
}

const SECRET = 'token-from-the-session'

/** A fake world: publishes and the authors write land in the ledger. */
function world(ledger: EffectLedger, over: Partial<FeedMapAuthorsDeps> = {}): FeedMapAuthorsDeps {
  return {
    publishState: async (record) =>
      ledger.happened(`publish:${record.seedLocalId}`)
        ? { seedUid: `uid-${record.seedLocalId}`, process: 'completed' }
        : { process: 'none' },
    publishRecord: async (record) => {
      ledger.hit(`publish:${record.seedLocalId}`, record.seedLocalId)
      return { seedUid: `uid-${record.seedLocalId}` }
    },
    writeAuthors: async (token, pipelineId, entries) => {
      expect(token).toBe(SECRET)
      ledger.hit('authors', JSON.stringify(entries))
      return { id: pipelineId } as never
    },
    retryPublish: () => {},
    restoreGaveUp: () => false,
    sleep: async () => {},
    ...over,
  }
}

const resources = { seed: () => true, session: () => SECRET, wallet: () => ({ address: '0xabc' }) }

function engine(deps: FeedMapAuthorsDeps, overrides: Partial<Parameters<typeof createRuns>[0]> = {}) {
  return createRuns({
    store: memoryStore(),
    definitions: [createFeedMapAuthorsRun(deps)],
    resources,
    bus: null,
    locks: createLockTable().locksFor('tab'),
    ...overrides,
  })
}

describe('assigning authors whose identities are drafts', () => {
  test('publishes each identity, then writes the entries under their uids', async () => {
    const ledger = new EffectLedger()
    const written: unknown[] = []
    const deps = world(ledger)
    const runs = engine({
      ...deps,
      writeAuthors: (token, pipelineId, entries) => {
        written.push(entries)
        return deps.writeAuthors(token, pipelineId, entries)
      },
    })
    const { id } = await runs.start(FEED_MAP_AUTHORS_KIND, INPUT)
    const end = await runs.wait(id, { ended: true })
    expect(end.status).toBe('completed')
    const swapped = [
      { value: 'Ada', refs: ['uid-ada-local'] },
      { value: 'Ada and Grace', refs: ['uid-ada-local', 'uid-grace-local', '0xknown'] },
    ]
    expect(written).toEqual([swapped])
    expect((await runs.get(id))?.run.output).toMatchObject({ entries: swapped, pipeline: { id: 7 } })
    expect(JSON.stringify(await runs.get(id))).not.toContain(SECRET)
    runs.close()
  })

  test('a stand-in is published for the feed’s publication', async () => {
    const keepers: unknown[] = []
    const deps = world(new EffectLedger())
    const runs = engine({
      ...deps,
      publishRecord: (record, account, publicationSeedUid) => {
        keepers.push(publicationSeedUid)
        return deps.publishRecord(record, account, publicationSeedUid)
      },
    })
    const { id } = await runs.start(FEED_MAP_AUTHORS_KIND, {
      ...INPUT,
      publicationSeedUid: '0xpub',
      records: [{ ...ada, standIn: true }],
    })
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    expect(keepers).toEqual(['0xpub'])
    runs.close()
  })

  test('a record that already has a uid isn’t published again', async () => {
    const ledger = new EffectLedger()
    const runs = engine(world(ledger))
    const { id } = await runs.start(FEED_MAP_AUTHORS_KIND, {
      ...INPUT,
      records: [{ ...ada, seedUid: 'uid-ada' }, grace],
    })
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    expect(ledger.happened('publish:ada-local')).toBe(false)
    expect((await runs.get(id))?.run.output).toMatchObject({
      entries: [{ value: 'Ada', refs: ['uid-ada'] }, expect.anything()],
    })
    runs.close()
  })

  test('a crash at any write publishes no identity twice and writes the entries once', async () => {
    const cases = await crashMatrix<FeedMapAuthorsInput>({
      definition: (ledger) => createFeedMapAuthorsRun(world(ledger)),
      input: INPUT,
      resources,
      exactlyOnce: ['publish:ada-local', 'publish:grace-local'],
    })
    expect(cases.length).toBeGreaterThanOrEqual(10)
  })

  test('with no wallet it waits, and carries on when one connects', async () => {
    const ledger = new EffectLedger()
    let wallet: { address: string } | null = null
    const runs = engine(world(ledger), { resources: { ...resources, wallet: () => wallet } })
    const { id } = await runs.start(FEED_MAP_AUTHORS_KIND, INPUT)
    expect((await runs.wait(id)).waitingFor).toBe('wallet')
    expect(ledger.steps()).toEqual([])
    wallet = { address: '0xabc' }
    await runs.settled()
    await runs.nudge('wallet')
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    runs.close()
  })

  test('a failed write stops the run, and Try again doesn’t publish again', async () => {
    const ledger = new EffectLedger()
    const deps = world(ledger)
    let broken = true
    const runs = engine({
      ...deps,
      writeAuthors: async (token, pipelineId, entries) => {
        if (broken) throw new Error('Server said no')
        return deps.writeAuthors(token, pipelineId, entries)
      },
    })
    const { id } = await runs.start(FEED_MAP_AUTHORS_KIND, INPUT)
    const failed = await runs.wait(id, { ended: true })
    expect(failed.status).toBe('failed')
    expect(failed.failedStep).toBe('authors')
    broken = false
    await runs.settled()
    await runs.retry(id)
    await runs.settled()
    expect((await runs.get(id))?.run.status).toBe('completed')
    expect(ledger.count('publish:ada-local')).toBe(1)
    expect(ledger.count('publish:grace-local')).toBe(1)
    runs.close()
  })
})

describe('what the confirm and the card show', () => {
  const row = (over: Partial<RunRow>): RunRow =>
    ({
      id: 'r',
      kind: FEED_MAP_AUTHORS_KIND,
      status: 'running',
      input: INPUT,
      subjects: [],
      createdAt: 1,
      updatedAt: 2,
      ...over,
    }) as RunRow
  const show = (over: Partial<RunRow>) =>
    authorsConfirmRunOf({ run: row(over), steps: [], hidden: false, publishStepIndex: 2, closingStepIndex: 5 })

  test('names the identity publishing', () => {
    const run = show({ currentStep: { key: 'publish:grace-local', attempt: 1, startedAt: 1 } })
    expect(run.state).toBe('running')
    expect(run.progress).toEqual({ index: 2, total: 2, record: grace })
  })

  test('a failed write is past the publish steps and names who wasn’t assigned', () => {
    const run = show({ status: 'failed', failedStep: 'authors', error: { name: 'Error', message: 'No' } })
    expect(run).toMatchObject({
      state: 'failed',
      closing: true,
      failedStep: 5,
      closingFailure: 'Couldn’t assign Ada, Grace',
      error: 'No',
    })
  })

  test('done says what happens to the name’s items', () => {
    expect(show({ status: 'completed' }).doneNote).toBe('New items by this name will publish under it.')
    expect(show({ status: 'completed', input: { ...INPUT, held: true } }).doneNote).toBe(
      'Items held for Ada, Grace wait in Runs.',
    )
  })

  test('the card row opens the saved feed', () => {
    const card = authorsCardRun(row({ currentStep: { key: 'authors', attempt: 1, startedAt: 1 } }), 0)
    expect(card).toMatchObject({ name: 'The Paper', href: '/auto-publish/7', phase: 'live', step: 'Saving the assignment' })
    expect(authorsCardRun(row({ status: 'completed' }), 0)).toMatchObject({ phase: 'done', line: 'Published Ada, Grace' })
  })
})
