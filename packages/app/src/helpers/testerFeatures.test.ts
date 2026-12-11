// The tester list (0305): read once per billing JWT; a failed read isn't kept.
import { expect, test } from 'bun:test'
import { testerFeaturesFor } from './testerFeatures'

test('one read per token, a new token reads again', async () => {
  let calls = 0
  const fetch = async () => {
    calls += 1
    return new Set(['handles'])
  }
  expect([...(await testerFeaturesFor('a', fetch))]).toEqual(['handles'])
  await testerFeaturesFor('a', fetch)
  expect(calls).toBe(1)
  await testerFeaturesFor('b', fetch)
  expect(calls).toBe(2)
})

test('a failed read is none, and the next asks again', async () => {
  let calls = 0
  const fetch = async () => {
    calls += 1
    if (calls === 1) throw new Error('503')
    return new Set(['handles'])
  }
  expect((await testerFeaturesFor('c', fetch)).size).toBe(0)
  expect([...(await testerFeaturesFor('c', fetch))]).toEqual(['handles'])
  expect(calls).toBe(2)
})
