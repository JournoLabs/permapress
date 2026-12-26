import { describe, expect, test } from 'bun:test'
import { authorEntries, removeAuthor, toggleAuthor } from './authorIds'

const ADA = { seedLocalId: 'adaLocal01', seedUid: `0x${'ab'.repeat(32)}` }
const BEA = { seedLocalId: 'beaLocal01' }
const STRANGER = `0x${'ee'.repeat(32)}`

describe('toggleAuthor', () => {
  test('adds at the end, by uid once published, and keeps an unknown id', () => {
    expect(toggleAuthor([STRANGER], ADA)).toEqual([STRANGER, ADA.seedUid])
    expect(toggleAuthor([STRANGER], BEA)).toEqual([STRANGER, BEA.seedLocalId])
  })

  test('takes the identity off by either id, in any case, and keeps an unknown id', () => {
    expect(toggleAuthor([ADA.seedLocalId, STRANGER], ADA)).toEqual([STRANGER])
    expect(toggleAuthor([STRANGER, ADA.seedUid.toUpperCase().replace('0X', '0x')], ADA)).toEqual([STRANGER])
    expect(toggleAuthor([ADA.seedLocalId, STRANGER, ADA.seedUid], ADA)).toEqual([STRANGER])
  })

  test('leaves the ids it was given alone', () => {
    const ids = [STRANGER]
    toggleAuthor(ids, ADA)
    expect(ids).toEqual([STRANGER])
  })
})

describe('authorEntries', () => {
  test('keeps the order, with null for an unknown id', () => {
    expect(authorEntries([STRANGER, ADA.seedUid], [ADA, BEA])).toEqual([
      { id: STRANGER, identity: null },
      { id: ADA.seedUid, identity: ADA },
    ])
  })

  test('lists an author once', () => {
    const ids = [ADA.seedLocalId, ADA.seedUid, STRANGER, STRANGER]
    expect(authorEntries(ids, [ADA]).map((e) => e.id)).toEqual([ADA.seedLocalId, STRANGER])
  })
})

describe('removeAuthor', () => {
  test('removes every entry that names the author, and nothing else', () => {
    expect(removeAuthor([ADA.seedLocalId, STRANGER, ADA.seedUid], { id: ADA.seedLocalId, identity: ADA })).toEqual([STRANGER])
    expect(removeAuthor([STRANGER, ADA.seedUid, STRANGER], { id: STRANGER, identity: null })).toEqual([ADA.seedUid])
  })
})
