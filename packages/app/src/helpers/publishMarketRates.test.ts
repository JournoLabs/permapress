// A portfolio's Publish sends its edited children as runs of their own, so its estimate is their sum.
import { afterAll, expect, mock, test } from 'bun:test'

const work = (over: Record<string, unknown> = {}) => ({
  publishMode: 'patch',
  seedCount: 1,
  newSeedCount: 0,
  newVersionCount: 0,
  attestationCount: 1,
  uploadCount: 0,
  uploadBytes: 0,
  ...over,
})
const works: Record<string, ReturnType<typeof work>> = {
  portfolio: work({ newSeedCount: 1, newVersionCount: 1, attestationCount: 3 }),
  a: work(),
  b: work({ attestationCount: 2 }),
}

const realSdk = await import('@seedprotocol/sdk')
mock.module('@seedprotocol/sdk', () => ({
  ...realSdk,
  summarizePublishWork: async (item: { id: string }) => works[item.id],
}))
const realPublish = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...realPublish,
  getCachedTokenPrices: async () => ({ ethUsd: 3000, arUsd: 10 }),
  getPublishPublicClient: () => ({ getGasPrice: async () => 1_000_000_000n }),
}))
const realFetch = globalThis.fetch
globalThis.fetch = (async () => new Response('1000000000')) as unknown as typeof fetch
afterAll(() => {
  globalThis.fetch = realFetch
})

const { estimateHostPublishCost, repriceHostPublishCost } = await import('./publishMarketRates')
const { estimatePublishCost } = realPublish
const item = (id: string) => ({ id }) as never

test('a portfolio with two edited children costs what the three runs cost', async () => {
  const rates = { ethUsd: 3000, arUsd: 10, gasPriceWei: 1_000_000_000n, winstonPerByte: 1000, fetchedAt: 1 }
  const apart = await Promise.all(
    Object.values(works).map((w) => estimatePublishCost(null as never, { rates, work: w as never })),
  )
  const gas = apart.reduce((sum, e) => sum + e.evm.gas, 0n)

  const together = await estimateHostPublishCost(item('portfolio'), { publishedFirst: [item('a'), item('b')] })

  expect(together.evm.gas).toBe(gas)
  expect(Number(together.evm.eth)).toBeCloseTo(Number(gas) / 1e9, 6)
  expect((await repriceHostPublishCost(together)).evm.gas).toBe(gas)
})
