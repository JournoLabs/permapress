import { describe, expect, test } from 'bun:test'
import {
  COVER_CENTRE,
  MAX_COVER_SCALE,
  coverFocalStyle,
  formatCoverFocal,
  isCoverCentre,
  panCoverFocal,
  parseCoverFocal,
  sealedCoverFocal,
} from './coverFocal'

describe('parseCoverFocal', () => {
  test('absent or unreadable is the centre at 1', () => {
    for (const v of [undefined, null, '', 'centre', '0.2', '0.1 0.2 1.1 9', 'a b', 42, {}]) {
      expect(parseCoverFocal(v)).toEqual(COVER_CENTRE)
    }
  })

  test('reads two or three numbers', () => {
    expect(parseCoverFocal('0.2 0.75')).toEqual({ x: 0.2, y: 0.75, scale: 1 })
    expect(parseCoverFocal(' 0.2  0.75 1.25 ')).toEqual({ x: 0.2, y: 0.75, scale: 1.25 })
  })

  test('clamps what another client sealed out of range', () => {
    expect(parseCoverFocal('-1 4 9')).toEqual({ x: 0, y: 1, scale: MAX_COVER_SCALE })
    expect(parseCoverFocal('0.5 0.5 0.2')).toEqual({ x: 0.5, y: 0.5, scale: 1 })
  })

  test('round-trips through formatCoverFocal', () => {
    const f = { x: 0.123456, y: 0.9, scale: 1.333 }
    expect(formatCoverFocal(f)).toBe('0.123 0.9 1.33')
    expect(parseCoverFocal(formatCoverFocal(f))).toEqual({ x: 0.123, y: 0.9, scale: 1.33 })
  })
})

test('isCoverCentre ignores differences below the sealed precision', () => {
  expect(isCoverCentre({ x: 0.5002, y: 0.4999, scale: 1.001 })).toBe(true)
  expect(isCoverCentre({ x: 0.5, y: 0.5, scale: 1.1 })).toBe(false)
})

test('sealedCoverFocal reads either name', () => {
  expect(sealedCoverFocal({ coverFocal: '0 0' })).toBe('0 0')
  expect(sealedCoverFocal({ cover_focal: '1 1' })).toBe('1 1')
})

test('coverFocalStyle scales about the focal point, and only when scaled', () => {
  expect(coverFocalStyle(COVER_CENTRE)).toEqual({ objectFit: 'cover', objectPosition: '50% 50%' })
  expect(coverFocalStyle({ x: 0.25, y: 0.1, scale: 1.2 })).toEqual({
    objectFit: 'cover',
    objectPosition: '25% 10%',
    transform: 'scale(1.2)',
    transformOrigin: '25% 10%',
  })
})

describe('panCoverFocal', () => {
  // A 3000×2000 photograph in a 1000×160 band: fitted to 1000×666.7, so it overflows 506.7px down.
  const box = { width: 1000, height: 160, naturalWidth: 3000, naturalHeight: 2000 }
  const overflowY = 2000 / 3 - 160

  test('dragging down shows more of the top', () => {
    const f = panCoverFocal(COVER_CENTRE, 0, overflowY / 10, box)
    expect(f.x).toBe(0.5)
    expect(f.y).toBeCloseTo(0.4, 5)
  })

  test('an axis the photograph does not overflow does not move', () => {
    expect(panCoverFocal(COVER_CENTRE, 300, 0, box)).toEqual(COVER_CENTRE)
  })

  test('scale adds overflow on both axes, and moves slower per pixel', () => {
    const f = panCoverFocal({ ...COVER_CENTRE, scale: 1.5 }, -50, 0, box)
    // Width 1500 at 1.5, overflow 500: 50px is a tenth.
    expect(f.x).toBeCloseTo(0.6, 5)
  })

  test('stays in 0–1, so the band stays covered', () => {
    expect(panCoverFocal(COVER_CENTRE, 0, 5000, box).y).toBe(0)
    expect(panCoverFocal(COVER_CENTRE, 0, -5000, box).y).toBe(1)
  })

  test('an image not yet loaded leaves the point alone', () => {
    expect(panCoverFocal(COVER_CENTRE, 10, 10, { ...box, naturalWidth: 0 })).toEqual(COVER_CENTRE)
  })
})
