import { describe, expect, test } from 'bun:test'
import { authorListOrder, authorNames, groupAuthorNames, startingPeople, suggestedRefs } from '~/helpers/authorsSection'

const ids = [
  { ref: 'mira', name: 'Mira Chen' },
  { ref: 'tomas', name: 'Tomás Reyes' },
  { ref: 'jide', name: 'Jide Okafor' },
  { ref: 'dana', name: 'Dana Ruiz' },
]
const feedNames = [
  { value: 'Hannah Lowe & J. Okafor', items: 1, newestIndex: 0 },
  { value: 'Tomás Reyes and Mira Chen', items: 2, newestIndex: 1 },
  { value: 'Mira Chen and Tomás Reyes', items: 6, newestIndex: 2 },
  { value: 'Dana Ruiz', items: 11, newestIndex: 3 },
]
const entries = [
  { value: 'Mira Chen and Tomás Reyes', refs: ['mira', 'tomas'] },
  { value: 'Dana Ruiz', refs: ['dana'] },
]
const held = new Map([['hannah lowe & j. okafor', { value: 'Hannah Lowe & J. Okafor', items: 1 }]])

describe('authorNames', () => {
  test('lists every name, with its entry and held count', () => {
    const names = authorNames({ feedNames, heldNames: held, entries, split: [] })
    expect(names.map((n) => n.value)).toEqual(feedNames.map((n) => n.value))
    expect(names[0]!.held).toBe(1)
    expect(names[2]!.entry?.refs).toEqual(['mira', 'tomas'])
  })

  test('with split on, a name with no entry is listed as its parts', () => {
    const names = authorNames({ feedNames, heldNames: new Map(), entries, split: ['and', '&'] })
    const values = names.map((n) => n.value)
    expect(values).toContain('Hannah Lowe')
    expect(values).toContain('J. Okafor')
    expect(values).not.toContain('Hannah Lowe & J. Okafor')
    // A name with its own entry is never split.
    expect(values).toContain('Mira Chen and Tomás Reyes')
    expect(names.find((n) => n.value === 'Hannah Lowe')!.from).toBe('Hannah Lowe & J. Okafor')
  })
})

describe('groupAuthorNames', () => {
  test('held names lead the undecided group; decided names keep their order', () => {
    const names = authorNames({ feedNames, heldNames: held, entries, split: [] })
    const { undecided, decided } = groupAuthorNames(names, names.map((n) => n.key).reverse())
    expect(undecided[0]!.value).toBe('Hannah Lowe & J. Okafor')
    expect(decided.map((n) => n.value)).toEqual(['Dana Ruiz', 'Mira Chen and Tomás Reyes'])
  })
})

describe('startingPeople', () => {
  test('a decided name starts on its entry', () => {
    expect(startingPeople('Mira Chen and Tomás Reyes', ids, entries)).toEqual([
      { part: 'Mira Chen', choice: { kind: 'identity', ref: 'mira', suggested: false } },
      { part: 'Tomás Reyes', choice: { kind: 'identity', ref: 'tomas', suggested: false } },
    ])
  })

  test('a joint name starts one row per part, on each suggestion', () => {
    expect(startingPeople('Hannah Lowe & J. Okafor', ids, entries)).toEqual([
      { part: 'Hannah Lowe', choice: { kind: 'none' } },
      { part: 'J. Okafor', choice: { kind: 'identity', ref: 'jide', suggested: true } },
    ])
  })

  test('the same people in another order start in this name’s order', () => {
    const rows = startingPeople('Tomás Reyes and Mira Chen', ids, entries)
    expect(rows.map((r) => r.choice)).toEqual([
      { kind: 'identity', ref: 'tomas', suggested: true },
      { kind: 'identity', ref: 'mira', suggested: true },
    ])
  })

  test('one name with no suggestion starts empty', () => {
    expect(startingPeople('Saltline Investigations', ids, entries)).toEqual([
      { part: 'Saltline Investigations', choice: { kind: 'none' } },
    ])
  })
})

describe('suggestedRefs', () => {
  test('a name whose every person is suggested offers them all', () => {
    expect(suggestedRefs('Tomás Reyes and Mira Chen', ids, entries)).toEqual(['tomas', 'mira'])
    expect(suggestedRefs('D. Ruiz', ids, entries)).toEqual(['dana'])
  })

  test('a name with a person nobody matches, or with an entry, offers nothing', () => {
    expect(suggestedRefs('Hannah Lowe & J. Okafor', ids, entries)).toEqual([])
    expect(suggestedRefs('Dana Ruiz', ids, entries)).toEqual([])
    expect(suggestedRefs('Saltline Investigations', ids, entries)).toEqual([])
  })
})

describe('authorListOrder', () => {
  test('names that point nowhere come first, held ones leading', () => {
    const names = authorNames({ feedNames, heldNames: held, entries, split: [] })
    expect(authorListOrder(names).map((key) => names.find((n) => n.key === key)!.value)).toEqual([
      'Hannah Lowe & J. Okafor',
      'Tomás Reyes and Mira Chen',
      'Mira Chen and Tomás Reyes',
      'Dana Ruiz',
    ])
  })
})
