// What the claim surfaces say a signature costs. Who pays is not settled, so nothing names a payer.
import { expect, mock, test } from 'bun:test'

let covered = false
let usd = 0.012
let asked: Record<string, unknown> = {}
let extra = 0
mock.module('@seedprotocol/publish', () => ({
  estimatePublishCost: async (_: unknown, { work }: { work: Record<string, unknown> }) => {
    asked = work
    return {}
  },
}))
mock.module('~/helpers/publishCost', () => ({
  isPublishCovered: () => covered,
  youPayUsd: () => usd,
  isVisiblePublishCostUsd: (n: number) => n > 0,
  formatPublishCostUsd: (n: number) => `$${n.toFixed(2)}`,
}))
mock.module('~/helpers/publishMarketRates', () => ({
  getHostMarketRates: async () => ({}),
  withExtraTransactions: (estimate: unknown, more: number) => {
    extra = more
    return estimate
  },
}))
const { claimCost } = await import('./claimCost')

test('the estimate, Covered, or nothing', async () => {
  expect(await claimCost({ attestations: 1, newIdentity: true }, 'record the claim')).toBe('About $0.01 to record the claim.')
  expect(asked).toMatchObject({ newSeedCount: 1, attestationCount: 2, uploadCount: 0 })
  covered = true
  expect(await claimCost({ attestations: 1 }, 'record the claim')).toBe('Covered.')
  covered = false
  usd = 0
  expect(await claimCost({ attestations: 1 }, 'record the claim')).toBeNull()
})

test('each publish, attestation and revocation is its own transaction', async () => {
  await claimCost({ attestations: 1 }, 'record the claim')
  expect(extra).toBe(0)
  await claimCost({ attestations: 1, newIdentity: true }, 'record the claim')
  expect(extra).toBe(1)
  await claimCost({ attestations: 1, revocations: 2 }, 'record the ask')
  expect(extra).toBe(2)
})
