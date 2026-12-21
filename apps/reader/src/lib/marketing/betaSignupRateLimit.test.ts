// The fixed-window limiter. Buckets are module state with no reset, so each test uses its own keys.
import { describe, expect, test } from 'bun:test'
import { consumeRateLimit } from './betaSignupRateLimit'

const HOUR = 60 * 60 * 1000
const t0 = 1_700_000_000_000

describe('consumeRateLimit', () => {
  test('allows `limit` calls in a window and refuses the next', () => {
    const results = Array.from({ length: 6 }, (_, i) => consumeRateLimit('window-a', 5, t0 + i))
    expect(results).toEqual([false, false, false, false, false, true])
    expect(consumeRateLimit('window-a', 5, t0 + HOUR - 1)).toBe(true)
  })

  test('a new window opens an hour after the first call, not the last', () => {
    for (let i = 0; i < 6; i++) consumeRateLimit('window-b', 5, t0 + i * 1000)
    expect(consumeRateLimit('window-b', 5, t0 + HOUR - 1)).toBe(true)
    expect(consumeRateLimit('window-b', 5, t0 + HOUR)).toBe(false)
    // The new window counts from its own start.
    for (let i = 1; i < 5; i++) expect(consumeRateLimit('window-b', 5, t0 + HOUR + i)).toBe(false)
    expect(consumeRateLimit('window-b', 5, t0 + HOUR + 5)).toBe(true)
  })

  test('keys are counted apart', () => {
    for (let i = 0; i < 2; i++) consumeRateLimit('keys-a', 1, t0)
    expect(consumeRateLimit('keys-a', 1, t0)).toBe(true)
    expect(consumeRateLimit('keys-b', 1, t0)).toBe(false)
  })

  test('an empty key shares the `unknown` bucket', () => {
    expect(consumeRateLimit('unknown', 1, t0)).toBe(false)
    expect(consumeRateLimit('', 1, t0)).toBe(true)
  })

  test('pruning past 500 keys keeps live windows', () => {
    for (let i = 0; i < 500; i++) consumeRateLimit(`prune-old-${i}`, 1, t0)
    consumeRateLimit('prune-live', 1, t0 + HOUR)
    // The prune on this call drops the 500 expired buckets and keeps prune-live's count.
    expect(consumeRateLimit('prune-live', 1, t0 + HOUR + 1)).toBe(true)
    expect(consumeRateLimit('prune-old-0', 1, t0 + HOUR + 1)).toBe(false)
  })
})
