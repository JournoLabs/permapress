/**
 * Our Seed writes and shared reads (helpers/sharedLoads.ts). Writes are not queued: since SDK
 * 0.7.9 an assignment appends its outbox op and `save()` waits for that op, so `setItemValue`
 * shows its value at once and saves alongside other writes.
 */
import assert from 'node:assert/strict'
import { setItemValue } from '../packages/app/src/helpers/portfolioStore'
import { createSharedLoads } from '../packages/app/src/helpers/sharedLoads'

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A property whose save takes `ms` and records when it ran. */
function fakeProperty(log: string[], name: string, ms: number, fail = false) {
  return {
    value: '' as unknown,
    saves: 0,
    async save() {
      this.saves++
      log.push(`start ${name}`)
      await sleep(ms)
      log.push(`end ${name}`)
      if (fail) throw new Error(name)
    },
  }
}

async function writesShowAtOnceAndSaveTogether() {
  const log: string[] = []
  const a = fakeProperty(log, 'a', 20)
  const b = fakeProperty(log, 'b', 5, true)
  const c = fakeProperty(log, 'c', 1)
  const item = (allProperties: Record<string, unknown>) => ({ modelName: 'PortfolioClip', allProperties })
  const writes = [
    setItemValue(item({ title: a }), 'title', 'A'),
    setItemValue(item({ image: b }), 'image', 'B'),
    // A relation property is found under its `Id` name.
    setItemValue(item({ postId: c }), 'post', 'C'),
  ]
  // Each value shows before any save has finished.
  assert.deepEqual([a.value, b.value, c.value], ['A', 'B', 'C'])
  const results = await Promise.allSettled(writes)
  assert.deepEqual(log.slice(0, 3), ['start a', 'start b', 'start c'], 'the saves ran together')
  assert.equal(results[0].status, 'fulfilled')
  assert.equal(results[1].status, 'rejected', 'a failed save rejects for its caller')
  assert.equal(results[2].status, 'fulfilled', 'and leaves the other writes alone')

  // The same value again is not saved again.
  await setItemValue(item({ title: a }), 'title', 'A')
  assert.equal(a.saves, 1)
}

async function readsAreShared() {
  const load = createSharedLoads<number>(5)
  let reads = 0
  const read = async () => {
    reads++
    await sleep(20)
    return reads
  }

  // Asked for together: one read.
  const [x, y] = await Promise.all([load('k', read), load('k', read)])
  assert.equal(reads, 1)
  assert.equal(x, 1)
  assert.equal(y, 1)

  // Asked for while a read runs: one more read after it, shared.
  reads = 0
  const first = load('k', read)
  await sleep(10)
  const [late1, late2] = await Promise.all([load('k', read), load('k', read)])
  assert.equal(await first, 1)
  assert.equal(late1, 2)
  assert.equal(late2, 2)
  assert.equal(reads, 2)

  // Different keys don't share.
  reads = 0
  await Promise.all([load('k', read), load('other', read)])
  assert.equal(reads, 2)

  // A failed read rejects its callers, and the next request reads again.
  const failing = createSharedLoads<number>(1)
  await assert.rejects(failing('k', async () => Promise.reject(new Error('read failed'))))
  assert.equal(await failing('k', async () => 7), 7)
}

await writesShowAtOnceAndSaveTogether()
await readsAreShared()
console.log('seed writes and shared reads: ok')
