// G13-02: the address field writes `slug` as it is typed (0075); the path still slugifies it (0083).
import { expect, test } from 'bun:test'
import { formatSlugTrunc, typedSlug } from './slug'

test('typing keeps lowercase letters, digits and single hyphens', () => {
  expect(typedSlug('The Ledger')).toBe('the-ledger')
  expect(typedSlug('Café  Society!!')).toBe('cafe-society-')
  expect(typedSlug('a--b')).toBe('a-b')
})

test('a hyphen being typed is kept until the next letter', () => {
  expect(typedSlug('my-')).toBe('my-')
  expect(typedSlug('my-l')).toBe('my-l')
})

test('a typed slug becomes a clean path segment', () => {
  expect(formatSlugTrunc(typedSlug('the-ledger-'), '0xABCDEF0123')).toBe('the-ledger-abcdef01')
})

test('it is capped at 64 characters, as slugify is', () => {
  expect(typedSlug('a'.repeat(80))).toHaveLength(64)
})
