// PP-0190: the one rule for when a section may be shown as Gallery (0200, 0340).
import { expect, test } from 'bun:test'
import { portfolioGalleryOk } from './portfolio'

test('Gallery needs at least one item, and an image on every one', () => {
  expect(portfolioGalleryOk([])).toBe(false)
  expect(portfolioGalleryOk([{ hasImage: true }])).toBe(true)
  expect(portfolioGalleryOk([{ hasImage: true }, { hasImage: false }])).toBe(false)
})
