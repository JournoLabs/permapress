// G05-11: a portfolio that fails to create takes its new Work section out again, and the orphan
// sweep covers section drafts that no stored `sections` row names.
import { afterEach, expect, mock, test } from 'bun:test'

const destroyed: string[] = []
let failPortfolio = false
let storedRows: Array<{ propertyName: string; value: string }> = []
let drafts: Record<string, Array<{ seedLocalId: string; seedUid?: string; createdAt: number; destroy: () => Promise<void> }>> = {}

const draft = (seedLocalId: string, createdAt = 0) => ({
  seedLocalId,
  createdAt,
  destroy: async () => {
    destroyed.push(seedLocalId)
  },
})

mock.module('@seedprotocol/sdk', () => ({
  createNewItem: async ({ modelName }: { modelName: string }) => {
    if (modelName === 'Portfolio' && failPortfolio) throw new Error('outbox write failed')
    return { seedLocalId: modelName === 'Portfolio' ? 'p1' : 's1' }
  },
  Item: {
    find: async ({ seedLocalId }: { seedLocalId?: string }) => (seedLocalId ? draft(seedLocalId) : undefined),
    all: async (modelName: string) => drafts[modelName] ?? [],
  },
  ItemProperty: { create: () => undefined },
  getCorrectId: (id: string) => ({ localId: id.startsWith('0x') ? undefined : id, uid: id.startsWith('0x') ? id : undefined }),
  getPublishPendingDiff: async () => ({ pendingProperties: [], lastPublishedVersionUid: null }),
  metadata: { propertyName: 'propertyName', propertyValue: 'propertyValue' },
  BaseDb: {
    getAppDb: () => ({
      select: () => ({
        from: () => ({
          where: async (names: string[]) =>
            storedRows.filter((r) => names.includes(r.propertyName)).map((r) => ({ value: r.value })),
        }),
      }),
    }),
  },
}))
mock.module('drizzle-orm', () => ({
  and: () => undefined,
  eq: () => undefined,
  or: () => undefined,
  inArray: (_column: unknown, names: string[]) => names,
}))
mock.module('~/helpers/toast', () => ({
  attempt: async (_l: string, _f: string, act: () => Promise<unknown>) => act(),
  failureToast: () => {},
  outcomeToast: () => {},
  noticeToast: () => {},
  undoAfterToast: () => {},
}))
mock.module('~/services/addPortfolioWork/addPortfolioWorkRuns', () => ({ addWorkRunning: async () => false }))

const { createPortfolio, softDelete, sweepOrphanedDrafts } = await import('./createPortfolio')

afterEach(() => {
  destroyed.length = 0
  failPortfolio = false
  storedRows = []
  drafts = {}
})

test('a portfolio create that fails removes the section it made first', async () => {
  failPortfolio = true
  await expect(createPortfolio()).rejects.toThrow('outbox write failed')
  expect(destroyed).toEqual(['s1'])
})

test('a portfolio create that lands keeps its section', async () => {
  expect(await createPortfolio()).toEqual({ seedLocalId: 'p1' })
  expect(destroyed).toEqual([])
})

test('softDelete throws for a value without destroy, and calls it otherwise', async () => {
  await expect(softDelete({ seedLocalId: 'bare' })).rejects.toThrow('bare has no destroy')
  await expect(softDelete(undefined)).rejects.toThrow('has no destroy')
  await softDelete(draft('d1'))
  expect(destroyed).toEqual(['d1'])
})

// Runs before the sweep that succeeds: a finished sweep is kept for the page load, a failed one isn't.
test('the sweep still finishes when an orphan has no destroy', async () => {
  drafts = { PortfolioClip: [{ seedLocalId: 'clip-bare', createdAt: 0 } as never, draft('clip-orphan')] }
  expect(await sweepOrphanedDrafts()).toBe(0)
  expect(destroyed).toEqual([])
})

test('the sweep removes old clip drafts no list names, and only logs orphaned section drafts', async () => {
  storedRows = [
    { propertyName: 'sections', value: JSON.stringify(['kept']) },
    { propertyName: 'clips', value: JSON.stringify(['clip-kept']) },
  ]
  drafts = {
    PortfolioSection: [draft('kept'), draft('orphan'), draft('new', Date.now())],
    PortfolioClip: [draft('clip-kept'), draft('clip-orphan')],
  }
  expect(await sweepOrphanedDrafts()).toBe(1)
  expect(destroyed).toEqual(['clip-orphan'])
})
