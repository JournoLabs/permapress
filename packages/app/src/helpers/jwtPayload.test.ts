import { describe, expect, test } from 'bun:test'
import { isJwtExpired } from './jwtPayload'

function tokenWith(payload: object): string {
  const b64url = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `eyJhbGciOiJIUzI1NiJ9.${b64url}.sig`
}

const NOW = 1_800_000_000_000

describe('isJwtExpired', () => {
  test('a token whose exp is ahead is live', () => {
    expect(isJwtExpired(tokenWith({ sub: '0xabc', exp: NOW / 1000 + 60 }), NOW)).toBe(false)
  })

  test('a token whose exp has passed is expired', () => {
    expect(isJwtExpired(tokenWith({ sub: '0xabc', exp: NOW / 1000 - 1 }), NOW)).toBe(true)
  })

  test('a token with no exp counts as expired, as the server refuses it', () => {
    expect(isJwtExpired(tokenWith({ sub: '0xabc' }), NOW)).toBe(true)
  })

  test('a token that cannot be read counts as expired', () => {
    expect(isJwtExpired('not-a-jwt', NOW)).toBe(true)
    expect(isJwtExpired('a.%%%.c', NOW)).toBe(true)
  })
})
