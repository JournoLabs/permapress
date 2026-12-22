// P12: a title names its posts' home. `source` points search engines at the post's original page;
// anything else, and a post with no usable original, keeps the PermaPress page.
import { expect, test } from 'bun:test'
import { canonicalHomeOf, postCanonicalUrl } from './canonicalHome'

const HOST = 'https://permapress.xyz/field-notes-3fa9/first-issue-71c2'

test('no value and unknown values are publication', () => {
  expect(canonicalHomeOf(undefined)).toBe('publication')
  expect(canonicalHomeOf(null)).toBe('publication')
  expect(canonicalHomeOf({})).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'elsewhere' })).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'publication' })).toBe('publication')
  expect(canonicalHomeOf({ canonicalHome: 'source' })).toBe('source')
  expect(canonicalHomeOf({ canonical_home: 'source' })).toBe('source')
})

test('source with an importUrl is the importUrl', () => {
  const post = { importUrl: 'https://example.com/first-issue/' }
  expect(postCanonicalUrl({ post, publication: { canonicalHome: 'source' }, hostUrl: HOST })).toBe(
    'https://example.com/first-issue/',
  )
  expect(postCanonicalUrl({ post, publication: { canonicalHome: 'publication' }, hostUrl: HOST })).toBe(HOST)
  expect(postCanonicalUrl({ post, publication: null, hostUrl: HOST })).toBe(HOST)
})

test('source without an importUrl is the host page', () => {
  for (const post of [{}, { importUrl: '' }, { importUrl: '  ' }, { importUrl: 42 }]) {
    expect(postCanonicalUrl({ post, publication: { canonicalHome: 'source' }, hostUrl: HOST })).toBe(HOST)
  }
})

test('a javascript: importUrl is never canonical', () => {
  for (const importUrl of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com/a', '//example.com/a']) {
    expect(postCanonicalUrl({ post: { importUrl }, publication: { canonicalHome: 'source' }, hostUrl: HOST })).toBe(
      HOST,
    )
  }
})
