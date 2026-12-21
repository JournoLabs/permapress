import { describe, expect, test } from 'bun:test'
import { bylineAskNeeded, bylineIdForName, publishedWithNoByline, suggestedByline, type CreatedByline } from './bylineAsk'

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

describe('bylineIdForName', () => {
  /** The name field's submit: create (or reuse) the identity, then save it as the byline. */
  const submit = async (
    held: { current: CreatedByline },
    name: string,
    create: (n: string) => Promise<{ seedLocalId: string }>,
    saveAuthors: (ids: string[]) => Promise<void>,
  ) => saveAuthors([await bylineIdForName(held, name, create)])

  test('a try after a failed save reuses the identity the first try created', async () => {
    const created: string[] = []
    const create = async (n: string) => {
      created.push(n)
      return { seedLocalId: `local-${created.length}` }
    }
    const saved: string[][] = []
    let refuse = true
    const saveAuthors = async (ids: string[]) => {
      saved.push(ids)
      if (refuse) {
        refuse = false
        throw new Error('refused')
      }
    }
    const held: { current: CreatedByline } = { current: null }

    await expect(submit(held, 'Ada', create, saveAuthors)).rejects.toThrow('refused')
    await submit(held, 'Ada', create, saveAuthors)

    expect(created).toEqual(['Ada'])
    expect(saved).toEqual([['local-1'], ['local-1']])
  })

  test('a different name creates its own identity', async () => {
    let n = 0
    const create = async () => ({ seedLocalId: `local-${++n}` })
    const held: { current: CreatedByline } = { current: { name: 'Ada', id: 'local-0' } }
    expect(await bylineIdForName(held, 'Grace', create)).toBe('local-1')
    expect(held.current).toEqual({ name: 'Grace', id: 'local-1' })
  })
})
