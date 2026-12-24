import { expect, test } from 'bun:test'
import { testAnswer } from './testAnswer'

const run = (over: { status?: string; error?: string | null; heldAuthor?: string | null } = {}) => ({
  status: 'Tested',
  error: null,
  heldAuthor: null,
  ...over,
})

test('a clean dry run would publish', () => {
  expect(testAnswer({ run: run(), missing: [] })).toEqual({ kind: 'publish', reason: null })
})

test('skipped wins', () => {
  expect(testAnswer({ skipped: true })).toEqual({ kind: 'skip', reason: null })
})

test('a held author is a hold, whatever else is missing', () => {
  expect(
    testAnswer({ run: run({ error: 'Nobody is assigned to Sam.', heldAuthor: 'Sam' }), missing: ['html'] }),
  ).toEqual({ kind: 'hold', reason: 'Nobody is assigned to Sam.' })
})

test('a missing required field is a hold', () => {
  const reason = 'Missing html: this item has no content:encoded.'
  expect(testAnswer({ run: run({ error: reason }), missing: ['html'] })).toEqual({ kind: 'hold', reason })
})

test('a listed test has no `missing`, so the sentence says it', () => {
  const listed = run({ error: 'Missing title, slug. Every post needs a title, slug and html.' })
  expect(testAnswer({ run: listed }).kind).toBe('hold')
  expect(testAnswer({ run: run({ error: 'Missing feed URL.' }) }).kind).toBe('fail')
})

test('any other error is a failure', () => {
  const reason = 'Could not extract this URL.'
  expect(testAnswer({ run: run({ error: reason }), missing: [] })).toEqual({ kind: 'fail', reason })
  expect(testAnswer({ run: run({ status: 'failed' }) })).toEqual({ kind: 'fail', reason: null })
})

test('no run and not skipped is not an answer', () => {
  expect(() => testAnswer({})).toThrow()
})
