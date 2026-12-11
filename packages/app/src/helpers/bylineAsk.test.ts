import { describe, expect, test } from 'bun:test'
import { bylineAskNeeded, publishedWithNoByline, suggestedByline } from './bylineAsk'

describe('bylineAskNeeded', () => {
  test('a draft with no authors asks', () => {
    expect(bylineAskNeeded({ authors: [], hasPublishedAnchor: false })).toBe(true)
    expect(bylineAskNeeded({ authors: undefined, hasPublishedAnchor: false })).toBe(true)
    expect(bylineAskNeeded({ authors: '', hasPublishedAnchor: false })).toBe(true)
  })

  test('a post that names someone never asks', () => {
    expect(bylineAskNeeded({ authors: ['id-1'], hasPublishedAnchor: false })).toBe(false)
    expect(bylineAskNeeded({ authors: '["id-1"]', hasPublishedAnchor: true })).toBe(false)
  })

  test('an update to a post published with no byline does not ask', () => {
    expect(bylineAskNeeded({ authors: [], hasPublishedAnchor: true })).toBe(false)
    expect(
      bylineAskNeeded({ authors: [], hasPublishedAnchor: true, pendingAuthors: { previousPublishedValue: [] } }),
    ).toBe(false)
  })

  test('removing the published author asks', () => {
    expect(
      bylineAskNeeded({
        authors: [],
        hasPublishedAnchor: true,
        pendingAuthors: { previousPublishedValue: ['id-1'] },
      }),
    ).toBe(true)
  })
})

describe('publishedWithNoByline', () => {
  test('is null before a publish', () => {
    expect(publishedWithNoByline({ authors: [], hasPublishedAnchor: false })).toBeNull()
  })

  test('reads the published value when the snapshot changes authors', () => {
    expect(
      publishedWithNoByline({
        authors: ['id-2'],
        hasPublishedAnchor: true,
        pendingAuthors: { previousPublishedValue: [] },
      }),
    ).toBe(true)
  })
})

describe('suggestedByline', () => {
  const a = { seedUid: '0xa', seedLocalId: 'la' }
  const b = { seedLocalId: 'lb' }

  test('the last byline when it is still listed, by uid or local id', () => {
    expect(suggestedByline([a, b], 'lb')).toBe('lb')
    expect(suggestedByline([a, b], 'la')).toBe('0xa')
    expect(suggestedByline([a, b], '0xa')).toBe('0xa')
  })

  test('else the first identity, or nothing', () => {
    expect(suggestedByline([a, b], 'gone')).toBe('0xa')
    expect(suggestedByline([b], null)).toBe('lb')
    expect(suggestedByline([], 'la')).toBeNull()
  })
})
