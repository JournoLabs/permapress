// P12: a title names its posts' home. `source` points search engines at the post's original page;
// anything else, and a post with no usable original, keeps the PermaPress page.
import { expect, test } from 'bun:test'
import { canonicalHomeOf, postCanonicalUrl, postOriginalUrl } from './canonicalHome'

const source = { canonicalHome: 'source' }

test('no value and unknown values are publication', () => {
  expect(canonicalHomeOf(undefined)).toBe('publication')
  expect(canonicalHomeOf(null)).toBe('publication')
  expect(canonicalHomeOf({})).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'elsewhere' })).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'publication' })).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'source' })).toBe('source')
  expect(canonicalHomeOf({ canonical_home: 'source' })).toBe('source')
})

test('the original address is normalised', () => {
  expect(postOriginalUrl({ importUrl: 'https://example.com/first-issue/' })).toBe('https://example.com/first-issue/')
  expect(postOriginalUrl({ import_url: ' HTTPS://Example.com ' })).toBe('https://example.com/')
  expect(postOriginalUrl({ importUrl: 'http://example.com:80/a b' })).toBe('http://example.com/a%20b')
})

test('an address that is missing, empty or not http(s) is no original', () => {
  for (const importUrl of [undefined, '', '  ', 42, 'https://', 'example.com/a']) {
    expect(postOriginalUrl({ importUrl })).toBeNull()
  }
  for (const importUrl of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com/a', '//example.com/a']) {
    expect(postOriginalUrl({ importUrl })).toBeNull()
  }
})

test('source with an original is canonical, in the form the History panel links', () => {
  const post = { importUrl: 'https://Example.com' }
  expect(postCanonicalUrl({ post, publication: source })).toBe('https://example.com/')
  expect(postCanonicalUrl({ post, publication: { canonicalHome: 'publication' } })).toBeNull()
  expect(postCanonicalUrl({ post, publication: null })).toBeNull()
})

test('source without a usable original names no other page', () => {
  expect(postCanonicalUrl({ post: {}, publication: source })).toBeNull()
  expect(postCanonicalUrl({ post: { importUrl: 'javascript:alert(1)' }, publication: source })).toBeNull()
})
