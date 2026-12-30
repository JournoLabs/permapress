// 0361: a title's `homeAddress` is its author's own site, which search engines are told has the
// original. Only a plain https origin counts.
import { expect, test } from 'bun:test'
import { homeAddressFrom, homeAddressOf } from './homeAddress'

test('an https origin is read, normalised', () => {
  for (const value of ['https://words.example.org', ' HTTPS://Words.Example.org/ ', 'https://words.example.org:443']) {
    expect(homeAddressFrom(value)).toBe('https://words.example.org')
  }
  expect(homeAddressFrom('https://bücher.example')).toBe('https://xn--bcher-kva.example')
})

test('anything else is no address', () => {
  for (const value of [
    undefined,
    null,
    42,
    '',
    '  ',
    'words.example.org',
    'http://words.example.org',
    'https://words.example.org/blog',
    'https://words.example.org?a=1',
    'https://words.example.org#a',
    'https://words.example.org:8443',
    'https://me:pw@words.example.org',
    'https://localhost',
    'https://192.0.2.1',
    'https://[::1]',
    'https://words.example.org.',
    'javascript:alert(1)',
    'https://words..example.org',
    'https://.example',
    'https://*.example.org',
    'https://a&b.example',
    'https://a.example"x=1',
    'https://-a.example',
    `https://${'a'.repeat(64)}.example`,
    `https://${'a.'.repeat(130)}example`,
  ]) {
    expect(homeAddressFrom(value)).toBeNull()
  }
})

test('a publication is read by either spelling', () => {
  expect(homeAddressOf({ homeAddress: 'https://a.example' })).toBe('https://a.example')
  expect(homeAddressOf({ home_address: 'https://a.example' })).toBe('https://a.example')
  // Cleared: the empty value is the newest, so no other spelling stands in for it.
  expect(homeAddressOf({ homeAddress: '', home_address: 'https://a.example' })).toBeNull()
  expect(homeAddressOf({})).toBeNull()
  expect(homeAddressOf(null)).toBeNull()
})
