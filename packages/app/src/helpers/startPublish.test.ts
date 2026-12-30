import { expect, mock, test } from 'bun:test'
import type { Item } from '@seedprotocol/sdk'

let outcome = 'already_publishing'
const realSeedAccount = await import('~/wallet/seedAccount')
mock.module('~/wallet/seedAccount', () => ({
  ...realSeedAccount,
  publishFromSeedAccount: async () => ({ outcome }),
}))

const { startPublish } = await import('./startPublish')

const refusalFor = async (seedOutcome: string) => {
  outcome = seedOutcome
  const result = await startPublish({} as Item<any>, null, async () => '0xabc')
  return result.outcome === 'refused' ? result.refusal : result.outcome
}

test('a publish stopped before it started isn’t called one in progress', async () => {
  expect(await refusalFor('stopped')).toBe('stopped')
})

test('a publish this tab or another holds is in progress', async () => {
  expect(await refusalFor('already_publishing')).toBe('in_progress')
  expect(await refusalFor('parked_in_other_tab')).toBe('in_progress')
})
