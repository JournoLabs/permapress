// Items and the Re-publish's runs (UX *What sharing the pipeline means*, 0299).
import { expect, test } from 'bun:test'
import type { FeedItemRunResponse } from './autoPublishApi'
import { itemsRuns, runRowState } from './feedRunRows'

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
