// The Handles tab's arithmetic and the field's sentences (0283, 0303): what the author sees before
// and after the API answers.
import { describe, expect, test } from 'bun:test'
import type { HandleRow } from './handlesApi'
import {
  HANDLE_REASONS,
  allowanceLine,
  changesLine,
  handleInput,
  handlesStanding,
  hasIncludedLeft,
  liveHandles,
  nextChangeSentence,
  nextClaim,
  opensUntilDate,
  pageLabel,
  shapeReason,
  verdictFor,
} from './handles'

const row = (handle: string, extra: Partial<HandleRow> = {}): HandleRow => ({
  handle,
  seedUid: `0x${'1'.padStart(64, '0')}`,
  schema: 'portfolio',
  kind: 'included',
  claimedAt: '2026-11-09T00:00:00Z',
  retiredAt: null,
  opensUntil: null,
  changesLeft: 3,
  nextChangeOn: null,
  ...extra,
})

describe('allowance', () => {
  test('reads used of included, never more than included', () => {
    expect(allowanceLine({ included: 1, used: 0 })).toBe('0 of 1 included with Premium')
    expect(allowanceLine({ included: 1, used: 1 })).toBe('1 of 1 included with Premium')
    expect(allowanceLine({ included: 1, used: 2 })).toBe('1 of 1 included with Premium')
  })

  test('a claim is included until the allowance is used', () => {
    expect(hasIncludedLeft({ included: 1, used: 0 })).toBe(true)
    expect(hasIncludedLeft({ included: 1, used: 1 })).toBe(false)
    expect(hasIncludedLeft({ included: 0, used: 0 })).toBe(false)
  })

  test('standing: the API says Premium, billing tells ended from never', () => {
    expect(handlesStanding({ included: 1 }, 'never')).toBe('premium')
    expect(handlesStanding({ included: 0 }, 'lapsed')).toBe('ended')
    expect(handlesStanding({ included: 0 }, 'never')).toBe('none')
    expect(handlesStanding({ included: 0 }, 'loading')).toBe('none')
  })

  test('the next claim: included while Premium has it, else bought where handles are sold', () => {
    expect(nextClaim('premium', { included: 1, used: 0, purchaseAvailable: true })).toBe('included')
    expect(nextClaim('premium', { included: 1, used: 1, purchaseAvailable: true })).toBe('buy')
    expect(nextClaim('premium', { included: 1, used: 1, purchaseAvailable: false })).toBe('none')
    expect(nextClaim('none', { included: 0, used: 0, purchaseAvailable: true })).toBe('buy')
    expect(nextClaim('none', { included: 0, used: 0, purchaseAvailable: false })).toBe('none')
    expect(nextClaim('ended', { included: 0, used: 1, purchaseAvailable: true })).toBe('buy')
  })

  test('changes of page: what is left this year, and when the next opens', () => {
    expect(changesLine(row('kaxline'))).toBe('3 of 3 changes left this year.')
    expect(changesLine(row('kaxline', { changesLeft: 1 }))).toBe('1 of 3 changes left this year.')
    expect(nextChangeSentence('2027-03-04T10:00:00Z', 'en-GB')).toBe(
      'This handle can open a different page again on 4 Mar 2027.',
    )
  })

  test('a retired handle names the day it stops opening its page', () => {
    expect(opensUntilDate('2027-11-06T12:00:00Z', 'en-GB')).toBe('6 Nov 2027')
    expect(opensUntilDate(null)).toBeNull()
  })

  test('retired handles leave the list', () => {
    const list = { handles: [row('kaxline'), row('old', { retiredAt: '2026-10-01T00:00:00Z' })] }
    expect(liveHandles(list).map((h) => h.handle)).toEqual(['kaxline'])
  })
})

describe('the field', () => {
  test('lowercases as typed and changes nothing else', () => {
    expect(handleInput('KAx Line_')).toBe('kax line_')
  })

  test.each([
    ['kax line', HANDLE_REASONS.notAllowed],
    ['kax_line', HANDLE_REASONS.notAllowed],
    ['ka', HANDLE_REASONS.tooShort],
    ['a'.repeat(31), HANDLE_REASONS.tooLong],
    ['-kax', HANDLE_REASONS.edgeHyphen],
    ['kax-', HANDLE_REASONS.edgeHyphen],
    ['kax--line', HANDLE_REASONS.doubleHyphen],
    ['kaxline-dc853e28', HANDLE_REASONS.truncTail],
  ])('%s: %s', (handle, reason) => {
    expect(shapeReason(handle)).toBe(reason)
  })

  test('a fine shape has no reason', () => {
    expect(shapeReason('kax-line')).toBeNull()
  })

  test('empty is idle; a fine shape waits for its own check', () => {
    expect(verdictFor('', null, null)).toEqual({ kind: 'idle' })
    expect(verdictFor('kaxline', null, null)).toEqual({ kind: 'checking' })
    const stale = { handle: 'kaxlin', answer: 'available', reason: null } as const
    expect(verdictFor('kaxline', stale, null)).toEqual({ kind: 'checking' })
  })

  test('a bad shape answers without waiting for the API', () => {
    expect(verdictFor('ka', null, null)).toEqual({ kind: 'refused', text: HANDLE_REASONS.tooShort })
  })

  test("the API's answers", () => {
    const check = (answer: 'available' | 'taken' | 'reserved', reason: string | null = null) => ({
      handle: 'kaxline',
      answer,
      reason,
    })
    expect(verdictFor('kaxline', check('available'), null)).toEqual({ kind: 'available' })
    expect(verdictFor('kaxline', check('taken', 'This handle is taken.'), null)).toEqual({
      kind: 'refused',
      text: 'Taken.',
    })
    expect(verdictFor('kaxline', check('reserved', 'This handle isn’t available.'), null)).toEqual({
      kind: 'reserved',
      text: 'This handle isn’t available.',
    })
  })

  test('your own handles say so instead of Taken', () => {
    const own = { handles: [row('kaxline'), row('old', { retiredAt: '2026-10-01T00:00:00Z' })] }
    const taken = (handle: string) => ({ handle, answer: 'taken', reason: null }) as const
    expect(verdictFor('kaxline', taken('kaxline'), own)).toEqual({ kind: 'refused', text: HANDLE_REASONS.yours })
    expect(verdictFor('old', taken('old'), own)).toEqual({ kind: 'refused', text: HANDLE_REASONS.retired })
  })
})

test('page labels name the kind where a person names two pages', () => {
  expect(pageLabel('publication', 'Field Notes')).toBe('Field Notes')
  expect(pageLabel('portfolio', 'Keith Axline')).toBe('Keith Axline’s portfolio')
  expect(pageLabel('identity', 'Keith Axline')).toBe('Keith Axline’s identity page')
})
