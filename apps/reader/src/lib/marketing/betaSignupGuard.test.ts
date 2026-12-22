// The beta-signup spam guards: the origin allowlist, the signed fill token and its window, and the
// Gmail-dot and garbage-text heuristics. Each takes `now` where time matters.
import { describe, expect, test } from 'bun:test'
import {
  clientIp,
  fillTokenError,
  isAllowedBrowserOrigin,
  isGarbageWhat,
  isSuspiciousGmail,
  issueFillToken,
} from './betaSignupGuard'

const request = (headers: Record<string, string>) =>
  new Request('https://permapress.xyz/api/beta-signup', { method: 'POST', headers })

describe('isAllowedBrowserOrigin', () => {
  test('a same-origin fetch passes without Origin or Referer', () => {
    expect(isAllowedBrowserOrigin(request({ 'sec-fetch-site': 'same-origin' }))).toBe(true)
  })

  test('Origin on the allowlist passes, in any case', () => {
    for (const origin of [
      'https://permapress.xyz',
      'https://WWW.PermaPress.xyz',
      'https://local.permapress.xyz:4321',
      'http://localhost:4321',
      'http://127.0.0.1:4321',
    ]) {
      expect(isAllowedBrowserOrigin(request({ origin }))).toBe(true)
    }
  })

  test('Origin off the allowlist is refused, subdomains and lookalikes included', () => {
    for (const origin of [
      'https://evil.example',
      'https://app.permapress.xyz',
      'https://permapress.xyz.evil.example',
      'null',
      'not a url',
    ]) {
      expect(isAllowedBrowserOrigin(request({ origin }))).toBe(false)
    }
  })

  test('Origin decides when present, even with an allowed Referer', () => {
    expect(
      isAllowedBrowserOrigin(
        request({ origin: 'https://evil.example', referer: 'https://permapress.xyz/beta' }),
      ),
    ).toBe(false)
  })

  test('Referer is the fallback without Origin', () => {
    expect(isAllowedBrowserOrigin(request({ referer: 'https://permapress.xyz/beta' }))).toBe(true)
    expect(isAllowedBrowserOrigin(request({ referer: 'https://evil.example/beta' }))).toBe(false)
    expect(isAllowedBrowserOrigin(request({ referer: '::' }))).toBe(false)
  })

  test('cross-site fetch metadata alone, or no headers at all, is refused', () => {
    expect(isAllowedBrowserOrigin(request({ 'sec-fetch-site': 'cross-site' }))).toBe(false)
    expect(isAllowedBrowserOrigin(request({}))).toBe(false)
  })
})

describe('clientIp', () => {
  test('the first X-Forwarded-For entry, then X-Real-IP, then CF-Connecting-IP', () => {
    expect(clientIp(request({ 'x-forwarded-for': ' 203.0.113.7 , 10.0.0.1' }))).toBe('203.0.113.7')
    expect(clientIp(request({ 'x-forwarded-for': ',', 'x-real-ip': '203.0.113.8' }))).toBe('203.0.113.8')
    expect(clientIp(request({ 'cf-connecting-ip': '203.0.113.9' }))).toBe('203.0.113.9')
    expect(clientIp(request({}))).toBe('unknown')
  })
})

describe('fill token', () => {
  const secret = 'test-secret'
  const issuedAt = 1_700_000_000_000

  test('a token filled between 2.5 s and 2 h is valid', () => {
    const token = issueFillToken(secret, issuedAt)
    expect(fillTokenError(token, secret, issuedAt + 2_500)).toBeNull()
    expect(fillTokenError(token, secret, issuedAt + 60_000)).toBeNull()
    expect(fillTokenError(token, secret, issuedAt + 2 * 60 * 60 * 1000)).toBeNull()
  })

  test('under 2.5 s is too fast; over 2 h is expired', () => {
    const token = issueFillToken(secret, issuedAt)
    expect(fillTokenError(token, secret, issuedAt)).toBe('too_fast')
    expect(fillTokenError(token, secret, issuedAt + 2_499)).toBe('too_fast')
    expect(fillTokenError(token, secret, issuedAt + 2 * 60 * 60 * 1000 + 1)).toBe('expired')
  })

  test('no token, or one that is not a string, is missing', () => {
    expect(fillTokenError(undefined, secret, issuedAt)).toBe('missing')
    expect(fillTokenError('', secret, issuedAt)).toBe('missing')
    expect(fillTokenError(issuedAt, secret, issuedAt)).toBe('missing')
  })

  test('a token without a payload or signature is invalid', () => {
    expect(fillTokenError('nodot', secret, issuedAt)).toBe('invalid')
    expect(fillTokenError('.sig', secret, issuedAt)).toBe('invalid')
    expect(fillTokenError(`${issuedAt}.`, secret, issuedAt)).toBe('invalid')
  })

  test('a tampered signature, a moved timestamp or another secret is invalid', () => {
    const token = issueFillToken(secret, issuedAt)
    const [payload, sig] = token.split('.') as [string, string]
    const flipped = `${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`
    expect(fillTokenError(`${payload}.${flipped}`, secret, issuedAt + 10_000)).toBe('invalid')
    // A shorter signature takes the length check before timingSafeEqual, which would throw.
    expect(fillTokenError(`${payload}.${sig.slice(1)}`, secret, issuedAt + 10_000)).toBe('invalid')
    expect(fillTokenError(`${issuedAt - 60_000}.${sig}`, secret, issuedAt + 10_000)).toBe('invalid')
    expect(fillTokenError(token, 'other-secret', issuedAt + 10_000)).toBe('invalid')
  })

  test('a correctly signed payload that is not a number is invalid', () => {
    // Issue a token whose payload is text by signing it the same way issueFillToken does.
    const forged = issueFillToken(secret, Number.NaN)
    expect(forged.startsWith('NaN.')).toBe(true)
    expect(fillTokenError(forged, secret, issuedAt)).toBe('invalid')
  })
})

describe('isSuspiciousGmail', () => {
  test('ordinary Gmail addresses pass', () => {
    for (const email of [
      'firstlast@gmail.com',
      'first.last@gmail.com',
      'first.middle.last@gmail.com',
      'first.last+news@googlemail.com',
    ]) {
      expect(isSuspiciousGmail(email)).toBe(false)
    }
  })

  test('four or more dots is suspicious, before the + tag and in any case', () => {
    expect(isSuspiciousGmail('a.b.c.d.e1@gmail.com')).toBe(true)
    expect(isSuspiciousGmail('Jo.Hn.Sm.It.h@GMAIL.com')).toBe(true)
    expect(isSuspiciousGmail('ab.cd.ef.gh.ij@googlemail.com')).toBe(true)
    // Dots after the + tag don't count.
    expect(isSuspiciousGmail('first.last+a.b.c.d@gmail.com')).toBe(false)
  })

  test('four parts with three single letters is suspicious', () => {
    expect(isSuspiciousGmail('a.b.c.dave@gmail.com')).toBe(true)
    expect(isSuspiciousGmail('a.b.cc.dave@gmail.com')).toBe(false)
  })

  test('other domains are never suspicious', () => {
    expect(isSuspiciousGmail('a.b.c.d.e.f@example.com')).toBe(false)
    expect(isSuspiciousGmail('a.b.c.d.e@gmail.co.uk')).toBe(false)
  })
})

describe('isGarbageWhat', () => {
  test('one run of 12 or more letters and digits is garbage', () => {
    expect(isGarbageWhat('aB3dE5gH7jK9')).toBe(true)
    expect(isGarbageWhat('xKq81mZpLw0vTr')).toBe(true)
  })

  test('empty, short, spaced or punctuated text passes', () => {
    for (const what of ['', 'aB3dE5gH7jK', 'A weekly newsletter', 'https://example.com', 'newsletter-about-cities']) {
      expect(isGarbageWhat(what)).toBe(false)
    }
  })
})
