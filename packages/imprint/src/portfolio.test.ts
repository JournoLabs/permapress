// PP-0190: the one rule for when a section may be shown as Gallery (0200, 0340).
import { expect, spyOn, test } from 'bun:test'
import { formatSealDate, formatSealDateShort, formatSealDateTime } from './format'
import { formatClipDate, portfolioGalleryOk } from './portfolio'

test('Gallery needs at least one item, and an image on every one', () => {
  expect(portfolioGalleryOk([])).toBe(false)
  expect(portfolioGalleryOk([{ hasImage: true }])).toBe(true)
  expect(portfolioGalleryOk([{ hasImage: true }, { hasImage: false }])).toBe(false)
})

test('a clip date prints its own UTC day, or the text as given when it is not a date', () => {
  expect(formatClipDate('2025-06-14')).toBe('14 Jun 2025')
  expect(formatClipDate(' 2025-08-01T23:30:00-02:00 ')).toBe('2 Aug 2025')
  // Near 1970 a count of milliseconds is small enough for formatSealDateShort to read as seconds.
  expect(formatClipDate('1970-06-01')).toBe('1 Jun 1970')
  expect(formatClipDate('1961-04-12')).toBe('12 Apr 1961')
  expect(formatClipDate(' undated ')).toBe('undated')
  expect(formatClipDate('')).toBe('')
})

test('a seal date prints its UTC day from seconds or milliseconds', () => {
  const at = Date.UTC(2026, 2, 12, 23, 5)
  for (const time of [at, at / 1000]) {
    expect(formatSealDate(time)).toBe('12 March 2026')
    expect(formatSealDateShort(time)).toBe('12 Mar 2026')
    expect(formatSealDateTime(time)).toBe('12 March 2026 at 23:05 UTC')
  }
})

test('printing a date builds no formatter', () => {
  const built = spyOn(Intl, 'DateTimeFormat')
  try {
    formatClipDate('2025-06-14')
    for (const format of [formatSealDate, formatSealDateShort, formatSealDateTime]) format(1_773_356_700)
    expect(built).not.toHaveBeenCalled()
  } finally {
    built.mockRestore()
  }
})
