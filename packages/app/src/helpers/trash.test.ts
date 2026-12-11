// G02-11: Trash matching keeps every case the three-test version matched, with two tests.
import { describe, expect, mock, test } from 'bun:test'

mock.module('~/db', () => ({ db: {} }))
mock.module('~/helpers/appState', () => ({ writeAppState: async () => {} }))
mock.module('~/helpers/toast', () => ({ failureToast: () => {}, undoAfterToast: () => {} }))
mock.module('dexie-react-hooks', () => ({ useLiveQuery: () => undefined }))

const { entryMatchesItem, isInTrash } = await import('./trash')

type Ids = { seedLocalId?: string; seedUid?: string }

/** The matcher before G02-11, as isInTrash ran it. */
function before(entry: { seedLocalId: string; seedUid?: string }, item: Ids): boolean {
  const itemId = item.seedUid || item.seedLocalId || ''
  if (!itemId) return false
  const byLocalId = Boolean(entry.seedLocalId && entry.seedLocalId === item.seedLocalId)
  const byUid = entry.seedUid != null && item.seedUid != null && entry.seedUid === item.seedUid
  const byItemId = Boolean((entry.seedUid || entry.seedLocalId) && (entry.seedUid || entry.seedLocalId) === itemId)
  return (entry.seedUid || entry.seedLocalId) === itemId || byLocalId || byUid || byItemId
}

const entries = [
  { seedLocalId: 'L1' },
  { seedLocalId: 'L1', seedUid: '0xU1' },
  { seedLocalId: '', seedUid: '0xU1' },
  { seedLocalId: 'L2', seedUid: '0xU2' },
  { seedLocalId: '' },
]
const items: Ids[] = [
  { seedLocalId: 'L1' },
  { seedLocalId: 'L1', seedUid: '0xU1' },
  { seedUid: '0xU1' },
  { seedLocalId: 'L2' },
  { seedLocalId: 'L9', seedUid: '0xU2' },
  { seedLocalId: 'L9', seedUid: '0xU9' },
  {},
]

describe('Trash matching', () => {
  test('matches exactly what the old matcher did, entry by item', () => {
    for (const entry of entries) {
      for (const item of items) {
        expect([entry, item, isInTrash('Post', item, { posts: [entry], identities: [], publications: [], portfolios: [] })])
          .toEqual([entry, item, before(entry, item)])
      }
    }
  })

  test('a local-id entry still names the item once it is published', () => {
    expect(entryMatchesItem({ seedLocalId: 'L1' }, { seedLocalId: 'L1', seedUid: '0xU1' })).toBe(true)
  })

  test('a uid entry names an item this device knows only from EAS', () => {
    expect(entryMatchesItem({ seedLocalId: '', seedUid: '0xU1' }, { seedUid: '0xU1' })).toBe(true)
  })

  test('another model’s list does not count', () => {
    const trash = { posts: [], identities: [{ seedLocalId: 'L1' }], publications: [], portfolios: [] }
    expect(isInTrash('Post', { seedLocalId: 'L1' }, trash)).toBe(false)
    expect(isInTrash('Identity', { seedLocalId: 'L1' }, trash)).toBe(true)
  })
})
