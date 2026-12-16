import { describe, expect, test } from 'bun:test'
import { identityName, portfolioName, postTitle, publicationName, relationUids, UNNAMED } from './seedData'
import { relationUidList } from './portfolioHistory'

describe('an unnamed record (0315)', () => {
  test('reads its kind noun', () => {
    expect(UNNAMED).toEqual({
      Post: 'Untitled post',
      Publication: 'Untitled publication',
      Portfolio: 'Untitled portfolio',
      Identity: 'Unnamed identity',
    })
    expect(postTitle({})).toBe('Untitled post')
    expect(publicationName({ name: '  ' })).toBe('Untitled publication')
    expect(portfolioName({})).toBe('Untitled portfolio')
    expect(identityName({ displayName: '' })).toBe('Unnamed identity')
  })

  test('a name wins over the fallback', () => {
    expect(postTitle({ title: ' Tide tables ' })).toBe('Tide tables')
    expect(portfolioName({ name: 'Ada Quill' })).toBe('Ada Quill')
    expect(identityName({ display_name: 'Ada' })).toBe('Ada')
  })
})

describe('relationUids', () => {
  const cases: [string, unknown, string[]][] = [
    ['an array of uids', ['0xAB', '0xcd'], ['0xAB', '0xcd']],
    ['its JSON', '["0xAB", {"seedUid": "0xCD"}]', ['0xAB', '0xCD']],
    ['records by seedUid or SeedUid', [{ seedUid: '0xAB' }, { SeedUid: '0xCD' }], ['0xAB', '0xCD']],
    ['one plain string, trimmed', ' 0xAB ', ['0xAB']],
    ['malformed JSON', '[0xAB', []],
    ['nothing', undefined, []],
    ['an empty string', '', []],
  ]
  for (const [name, value, uids] of cases) {
    test(name, () => {
      expect(relationUids(value)).toEqual(uids)
      expect(relationUidList(value)).toEqual(uids.map((u) => u.toLowerCase()))
    })
  }
})
