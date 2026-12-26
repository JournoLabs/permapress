// Back from a handle's Checkout: a buyer whose claim worked is never told they were refunded.
import { expect, test } from 'bun:test'
import { awaitBoughtHandle } from './handleCheckoutReturn'
import type { HandleCheck, HandlesList } from './handlesApi'

const list = (...handles: string[]) => ({ handles: handles.map((handle) => ({ handle })) }) as unknown as HandlesList
const answer = (a: HandleCheck['answer']): HandleCheck => ({ handle: 'ada', answer: a, reason: null })

/** Plays each answer in turn, repeating the last; `null` is a failed request. */
function play({
  lists,
  checks,
  gone = false,
}: {
  lists: (HandlesList | null)[]
  checks: (HandleCheck | null)[]
  gone?: boolean
}) {
  const next = <T>(from: T[]) => (from.length > 1 ? from.shift()! : from[0]!)
  const counts = { lists: 0, waits: 0 }
  const result = awaitBoughtHandle({
    handle: 'ada',
    readList: async () => (counts.lists++, next(lists)),
    check: async () => next(checks),
    pageGone: () => gone,
    wait: async () => void counts.waits++,
    polls: 4,
  })
  return { result, counts }
}

test('claimed: the list has it', async () => {
  expect(await play({ lists: [list('ada')], checks: [answer('taken')] }).result).toBe('claimed')
})

test('claimed after a few polls while it is still free', async () => {
  const run = play({ lists: [list(), list(), list('ada')], checks: [answer('available')] })
  expect(await run.result).toBe('claimed')
  expect(run.counts.waits).toBe(2)
})

test('the race: the webhook claims between the list and the check', async () => {
  const run = play({ lists: [list(), list('ada')], checks: [answer('taken')] })
  expect(await run.result).toBe('claimed')
  expect(run.counts.waits).toBe(0)
})

test('claimedFirst: taken, and a list read after that is without it', async () => {
  const run = play({ lists: [list('other')], checks: [answer('taken')] })
  expect(await run.result).toBe('claimedFirst')
  expect(run.counts.lists).toBe(2)
})

test('a failed list read says nothing about who holds it: keep polling', async () => {
  expect(await play({ lists: [null, null, list('ada')], checks: [answer('taken')] }).result).toBe('claimed')
  expect(await play({ lists: [null], checks: [answer('taken')] }).result).toBe('pending')
  expect(await play({ lists: [list(), null, list()], checks: [answer('taken')] }).result).toBe('claimedFirst')
})

test('pageGone: still free on the second look, and the page was unpublished', async () => {
  const run = play({ lists: [list()], checks: [answer('available')], gone: true })
  expect(await run.result).toBe('pageGone')
  expect(run.counts.waits).toBe(1)
})

test('pending: still free, the page not known to be gone, until the polls run out', async () => {
  const run = play({ lists: [list()], checks: [answer('available')] })
  expect(await run.result).toBe('pending')
  expect(run.counts.waits).toBe(4)
})

test('a failed check is not an answer', async () => {
  expect(await play({ lists: [list()], checks: [null], gone: true }).result).toBe('pending')
})
