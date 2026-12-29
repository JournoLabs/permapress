// Items and the Re-publish's runs (UX *What sharing the pipeline means*, 0299).
import { expect, test } from 'bun:test'
import type { FeedItemRunResponse } from './autoPublishApi'
import { itemsRuns, runPageUrl, runRowState } from './feedRunRows'

const run = (id: number, over: Partial<FeedItemRunResponse> = {}): FeedItemRunResponse => ({
  id,
  itemKey: `item-${id}`,
  itemTitle: `Item ${id}`,
  status: 'sealed',
  error: null,
  seedUid: null,
  createdAt: '2026-12-10T14:00:00Z',
  migrationId: null,
  ...over,
})

test('a held Re-publish run is in Needs you with its eyebrow', () => {
  const held = run(2, { status: 'held', error: '"M. Ruiz" isn\'t on the authors list.', heldAuthor: 'M. Ruiz', migrationId: 3 })
  const failed = run(3, { status: 'failed', error: 'The page is gone from ghost.test (404).', migrationId: 3 })
  const feedHeld = run(4, { status: 'held', heldAuthor: 'J. Okafor' })
  const { needsYou } = itemsRuns([run(1), held, failed, feedHeld, run(5, { status: 'sealed', migrationId: 3 })])
  expect(needsYou.map((r) => r.id)).toEqual([2, 3, 4])
  expect(runRowState(held, true).eyebrow).toBe('From the Re-publish')
  expect(runRowState(failed, true).eyebrow).toBe('From the Re-publish')
  expect(runRowState(feedHeld, true).eyebrow).toBeNull()
})

test('All items leaves Re-publish runs out', () => {
  const { allItems } = itemsRuns([
    run(1),
    run(2, { status: 'held', migrationId: 3 }),
    run(3, { status: 'sealed', migrationId: 3 }),
    run(4, { status: 'failed' }),
  ])
  expect(allItems.map((r) => r.id)).toEqual([1, 4])
})

const failed = run(6, { status: 'failed', error: 'The page is gone.', migrationId: 3 })
const held = run(7, { status: 'held', error: 'Waiting on a name.', heldAuthor: 'M. Ruiz', migrationId: 3 })
const running = { status: 'running', unassignedAuthor: null } as const

test("a Re-publish's failed run is tried again with Auto-publish off, as the API allows", () => {
  expect(runRowState(failed, false, { republish: running })).toMatchObject({ canRetry: true, retryFact: null })
  expect(runRowState(failed, false, { republish: { ...running, status: 'done' } }).canRetry).toBe(true)
  // A feed's own run still waits for Turn on.
  expect(runRowState(run(8, { status: 'failed' }), false)).toMatchObject({ canRetry: false, retryFact: 'Turn on to try again.' })
})

test("a held Re-publish run offers Try again once its name is assigned, with Auto-publish off", () => {
  expect(runRowState(held, false, { republish: running, holding: true })).toMatchObject({
    heldAuthor: 'M. Ruiz',
    canRetry: false,
    retryFact: null,
  })
  expect(runRowState(held, false, { republish: running, holding: true, isAssigned: () => true })).toMatchObject({
    heldAuthor: null,
    canRetry: true,
    detail: 'M. Ruiz is assigned now.',
  })
})

test('a paused or cancelled Re-publish offers no retry, on or off', () => {
  for (const on of [true, false]) {
    for (const r of [failed, held]) {
      expect(runRowState(r, on, { republish: { ...running, status: 'paused' } })).toMatchObject({
        canRetry: false,
        retryFact: 'Resume to try again.',
      })
      expect(runRowState(r, on, { republish: { ...running, status: 'cancelled' } })).toMatchObject({
        canRetry: false,
        heldAuthor: null,
        retryFact: 'This Re-publish was cancelled.',
      })
    }
  }
})

test("a Re-publish not read yet offers no retry it can't vouch for", () => {
  expect(runRowState(failed, true)).toMatchObject({ canRetry: false, retryFact: null })
})

test("a held Re-publish run follows the Re-publish's own rule for the name, else the pipeline's", () => {
  const own = (unassignedAuthor: 'hold' | 'name_only' | null) => ({ status: 'running', unassignedAuthor }) as const
  expect(runRowState(held, true, { republish: own('name_only'), holding: true }).canRetry).toBe(true)
  expect(runRowState(held, true, { republish: own('hold'), holding: false }).heldAuthor).toBe('M. Ruiz')
  expect(runRowState(held, true, { republish: own(null), holding: false }).canRetry).toBe(true)
})

test('a run support has to check offers no retry, whatever its feed or Re-publish is doing', () => {
  const unmatched = { status: 'failed', error: 'What landed can’t be matched to this item.', needsCheck: true }
  const fact = 'Support needs to check this before it can be tried again.'
  for (const enabled of [true, false]) {
    expect(runRowState(unmatched, enabled)).toMatchObject({ kind: 'failed', canRetry: false, retryFact: fact })
  }
  for (const status of ['running', 'paused', 'cancelled'] as const) {
    const republish = { status, unassignedAuthor: null }
    expect(runRowState({ ...unmatched, migrationId: 3 }, true, { republish })).toMatchObject({ canRetry: false, retryFact: fact })
  }
  expect(runRowState({ ...unmatched, needsCheck: false }, true).canRetry).toBe(true)
})

test('an unpublished post has no page link', () => {
  const sealed = run(9, { seedUid: `0x${'ab'.repeat(32)}`, migrationId: 3 })
  expect(runPageUrl(sealed, 'https://permapress.xyz')).toContain('/posts/item-9-')
  expect(runPageUrl(sealed, 'https://permapress.xyz', true)).toBeNull()
})

test('a published run names the stand-ins it made (0251)', () => {
  expect(runRowState(run(8), true).detail).toBeNull()
  expect(runRowState(run(8, { newStandIns: ['Jane Doe'] }), true).detail).toBe('by Jane Doe, a new kept byline')
  expect(runRowState(run(8, { newStandIns: ['A', 'B', 'C'] }), true).detail).toBe('by A, B and C, new kept bylines')
})

test('an item waiting for its site to be read again says so', () => {
  const error = "Couldn't read mag.test to check its link. Trying again."
  const waiting = { status: 'detected', error, heldAuthor: null, newStandIns: [], migrationId: null, needsCheck: false }
  expect(runRowState(waiting, true)).toMatchObject({ label: 'Preparing…', detail: error, canRetry: false })
  expect(runRowState({ ...waiting, error: '' }, true).detail).toBeNull()
})
