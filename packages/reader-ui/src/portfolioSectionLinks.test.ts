import { describe, expect, test } from 'bun:test'
import { cubicBezier, parseCubicBezier, parseDuration, travelDuration } from './portfolioSectionLinks'

describe('travel tokens (0276)', () => {
  test('durations read in ms or s, and nothing else', () => {
    expect(parseDuration('800ms')).toBe(800)
    expect(parseDuration(' 1.3s ')).toBe(1300)
    expect(parseDuration('0ms')).toBe(0)
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('fast')).toBeNull()
  })

  test('a cubic-bezier reads as four numbers', () => {
    expect(parseCubicBezier('cubic-bezier(0.45, 0, 0.15, 1)')).toEqual([0.45, 0, 0.15, 1])
    expect(parseCubicBezier('ease-in')).toBeNull()
    expect(parseCubicBezier('cubic-bezier(1, 2)')).toBeNull()
  })
})

describe('travelDuration', () => {
  test('grows with the square root of the distance, from min to max', () => {
    expect(travelDuration(0, 800, 1300)).toBe(800)
    expect(travelDuration(1250, 800, 1300)).toBe(1050)
    expect(travelDuration(5000, 800, 1300)).toBe(1300)
    expect(travelDuration(-5000, 800, 1300)).toBe(1300)
    expect(travelDuration(20000, 800, 1300)).toBe(1300)
  })

  test('is instant under reduced motion, where the tokens are zero (0167)', () => {
    expect(travelDuration(3000, 0, 0)).toBe(0)
  })
})

describe('cubicBezier', () => {
  const ease = cubicBezier(0.45, 0, 0.15, 1)

  test('starts at 0, ends at 1 and never overshoots', () => {
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    let previous = 0
    for (let t = 0.05; t < 1; t += 0.05) {
      const y = ease(t)
      expect(y).toBeGreaterThanOrEqual(previous)
      expect(y).toBeLessThanOrEqual(1)
      previous = y
    }
  })

  test('lifts off slowly and spends longer arriving', () => {
    expect(ease(0.1)).toBeLessThan(0.05)
    expect(ease(0.5)).toBeGreaterThan(0.7)
  })

  test('the linear curve is linear', () => {
    const linear = cubicBezier(0, 0, 1, 1)
    expect(linear(0.3)).toBeCloseTo(0.3, 3)
  })
})
