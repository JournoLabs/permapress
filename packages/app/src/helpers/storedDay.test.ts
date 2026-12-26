// One reading of a stored date for the Post fields, the portfolio item sheet and Add work.
import { expect, test } from 'bun:test'
import { storedDay } from './storedDay'

test('a day stays as it is', () => {
  expect(storedDay('2025-06-03')).toBe('2025-06-03')
  expect(storedDay(' 2025-06-03 ')).toBe('2025-06-03')
  expect(storedDay('2024-02-29')).toBe('2024-02-29')
})

test('a datetime keeps the page’s own day, not the UTC one', () => {
  expect(storedDay('2025-06-03T23:30:00-04:00')).toBe('2025-06-03')
  expect(storedDay('2025-06-03T00:30:00+09:00')).toBe('2025-06-03')
  expect(storedDay('2003-11-13T18:08:55Z')).toBe('2003-11-13')
  expect(storedDay('2025-06-03 08:00')).toBe('2025-06-03')
})

test('a date in another form is converted', () => {
  expect(storedDay('Tue, 03 Jun 2025 08:00:00 GMT')).toBe('2025-06-03')
})

test('a day that doesn’t exist is not a date', () => {
  expect(storedDay('2025-13-45')).toBeUndefined()
  expect(storedDay('2025-13-45T08:00:00Z')).toBeUndefined()
  expect(storedDay('2025-02-30')).toBeUndefined()
  expect(storedDay('2023-02-29')).toBeUndefined()
})

test('text that isn’t a date, blank text and other types give nothing', () => {
  for (const raw of ['soon', '', '  ', undefined, null, 1748937600000, {}]) expect(storedDay(raw)).toBeUndefined()
})
