// P3-20: a failed query init is not kept for the life of the isolate. P3-16: on Vercel the query
// file cache goes to a writable directory.
import { expect, mock, test } from 'bun:test'

let initCalls = 0
let failNext = true
mock.module('@seedprotocol/query', () => ({
  initializeQueryPlatform: async () => {
    initCalls += 1
    if (failNext) {
      failNext = false
      throw new Error('registrar failed')
    }
  },
  getSeed: async () => null,
  getSeeds: async () => new Map(),
  queryBySchema: async () => ({ items: [], hasMore: false }),
  getClaims: async () => new Map(),
  claimsByIdentity: async () => [],
}))
mock.module('@seedprotocol/eas', () => ({ configureEasReadChain: () => {} }))

process.env.VERCEL = '1'
delete process.env.CACHE_DIR
const { ensureQuery } = await import('./query')

test('a rejected init is retried on the next call', async () => {
  await expect(ensureQuery()).rejects.toThrow('registrar failed')
  await ensureQuery()
  expect(initCalls).toBe(2)
})

test('on Vercel the cache directory defaults under the temp dir', () => {
  expect(process.env.CACHE_DIR).toMatch(/seed-query-cache$/)
  expect(process.env.CACHE_DIR).not.toBe('./cache')
})
