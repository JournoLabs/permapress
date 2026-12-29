import { describe, expect, test } from 'bun:test'
import {
  portfolioChangesSinceFirst,
  portfolioPublishesFromChangelogs,
  relationUidList,
  type PortfolioChange,
} from './portfolioHistory'

const V1 = '0x' + 'a'.repeat(64)
const V2 = '0x' + 'b'.repeat(64)
const SECTION = (n: number) => '0x' + String(n).repeat(64).slice(0, 64)
const CLIP = (n: number) => '0x' + 'c'.repeat(62) + String(n).padStart(2, '0')
const REPORTING = SECTION(1)
const RADIO = SECTION(2)

let attestations = 0
const at = (
  time: number,
  property: string,
  nextValue: unknown,
  previousValue?: unknown,
  versionUid = V1,
): PortfolioChange => ({
  at: time,
  versionUid,
  property,
  attestationUid: `0x${String(++attestations).padStart(64, '0')}`,
  nextValue,
  previousValue,
})

describe('relationUidList', () => {
  test('reads arrays of uids or records, and their JSON', () => {
    expect(relationUidList(['0xAB', { seedUid: '0xCD' }])).toEqual(['0xab', '0xcd'])
    expect(relationUidList('["0xAB"]')).toEqual(['0xab'])
    expect(relationUidList(undefined)).toEqual([])
  })
})

test('a clip the site hides is in no list or count, and its Publish says nothing of it (0357)', () => {
  const history = portfolioPublishesFromChangelogs({
    portfolio: [at(100, 'sections', [RADIO])],
    sections: [
      {
        seedUid: RADIO,
        name: 'Radio',
        entries: [
          at(99, 'clips', [CLIP(1), CLIP(2)]),
          at(1000, 'clips', [CLIP(1), CLIP(2), CLIP(3), CLIP(4)], [CLIP(1), CLIP(2)]),
          at(2000, 'clips', [CLIP(1), CLIP(2), CLIP(3), CLIP(4), CLIP(5)], [CLIP(1), CLIP(2), CLIP(3), CLIP(4)]),
        ],
      },
    ],
    hiddenClips: [CLIP(2).toUpperCase().replace('0X', '0x'), CLIP(3), CLIP(5)],
  })
  expect(history.map((p) => p.label)).toEqual(['Changed the record', 'Added 1 clip to Radio', 'First sealed'])
  expect(history.map((p) => p.sections[0]!.addedClips.map((c) => c.seedUid))).toEqual([[], [CLIP(4)], [CLIP(1)]])
})

describe('portfolioPublishesFromChangelogs (0277)', () => {
  // First Publish: the portfolio, Reporting with two clips. A minute later than 60 s: Radio added.
  // Then Reporting reordered, then a description edit with a clip added to Radio, then a settings change.
  const history = portfolioPublishesFromChangelogs({
    portfolio: [
      at(100, 'name', 'Ada Quill'),
      at(101, 'sections', [REPORTING]),
      at(102, 'coverImage', '0xcover'),
      at(500, 'sections', [REPORTING, RADIO], [REPORTING]),
      at(2000, 'description', 'Coast reporter'),
      at(3000, 'earlierVersions', 'hidden'),
    ],
    sections: [
      {
        seedUid: REPORTING,
        name: 'Reporting',
        entries: [at(98, 'name', 'Reporting'), at(99, 'clips', [CLIP(1), CLIP(2)]), at(1000, 'clips', [CLIP(2), CLIP(1)], [CLIP(1), CLIP(2)])],
      },
      {
        seedUid: RADIO,
        name: 'Radio',
        entries: [
          at(498, 'name', 'Radio'),
          at(499, 'clips', [CLIP(3)]),
          at(1995, 'clips', [CLIP(3), CLIP(4), CLIP(5)], [CLIP(3)]),
        ],
      },
    ],
    clipTitles: new Map([[CLIP(4), 'Tide tables']]),
  })

  test('groups attestations across seeds into Publishes, newest first', () => {
    expect(history.map((p) => p.at)).toEqual([3000, 2000, 1000, 500, 102])
  })

  test('names each row from what changed', () => {
    expect(history.map((p) => p.label)).toEqual([
      'Changed the earlier versions setting',
      'Added 2 clips to Radio and changed the description',
      'Reordered Reporting',
      'Added the Radio section',
      'First sealed',
    ])
  })

  test("a row holds the portfolio's attestations and each section's, with the clips it added", () => {
    const edit = history[1]!
    expect(edit.properties.map((p) => p.property)).toEqual(['description'])
    expect(edit.sections).toHaveLength(1)
    expect(edit.sections[0]!.name).toBe('Radio')
    expect(edit.sections[0]!.addedClips).toEqual([
      { seedUid: CLIP(4).toLowerCase(), title: 'Tide tables' },
      { seedUid: CLIP(5).toLowerCase(), title: null },
    ])
    // A new section lists every clip it arrived with.
    expect(history[3]!.sections[0]!.addedClips.map((c) => c.seedUid)).toEqual([CLIP(3).toLowerCase()])
  })

  test('a Publish of sections alone has no portfolio Version', () => {
    expect(history[2]!.versionUid).toBeNull()
    expect(history[1]!.versionUid).toBe(V1)
    expect(history[1]!.sharesVersion).toBe(true)
    expect(history[4]!.sharesVersion).toBe(false)
  })

  test('records the cover the Publish set', () => {
    expect(history[4]!.coverSeedUid).toBe('0xcover')
    expect(history[1]!.coverSeedUid).toBeNull()
  })

  test('a settings change is a row that the count leaves out (0278)', () => {
    expect(history[0]!.settingsOnly).toBe(true)
    expect(portfolioChangesSinceFirst(history)).toBe(3)
  })

  test('a removed section or clip is counted, and a new portfolio Version splits a Publish', () => {
    const removed = portfolioPublishesFromChangelogs({
      portfolio: [
        at(10, 'sections', [REPORTING, RADIO]),
        at(20, 'sections', [REPORTING], [REPORTING, RADIO], V2),
      ],
      sections: [{ seedUid: REPORTING, name: 'Reporting', entries: [at(5, 'clips', [CLIP(1)]), at(18, 'clips', [], [CLIP(1)])] }],
    })
    expect(removed.map((p) => p.label)).toEqual(['Removed a section and removed 1 clip from Reporting', 'First sealed'])
    expect(removed[0]!.versionUid).toBe(V2)
    expect(removed[0]!.sharesVersion).toBe(false)
  })

  test('a Publish that changed only clips is a row, and a clip\'s first attestations are not an edit (0296)', () => {
    const edited = portfolioPublishesFromChangelogs({
      portfolio: [at(10, 'sections', [REPORTING]), at(5000, 'dates', 'hidden')],
      sections: [{ seedUid: REPORTING, name: 'Reporting', entries: [at(8, 'clips', [CLIP(1), CLIP(2)])] }],
      clips: [
        { seedUid: CLIP(1), entries: [at(5, 'title', 'Tide tables'), at(900, 'title', 'Tide tables, revised'), at(901, 'note', 'n')] },
        { seedUid: CLIP(2), entries: [at(6, 'title', 'Harbour'), at(2000, 'role', 'Writer'), at(5001, 'outlet', 'Gazette')] },
      ],
      clipTitles: new Map([[CLIP(1).toUpperCase().replace('0X', '0x'), 'Tide tables, revised']]),
    })
    expect(edited.map((p) => p.label)).toEqual([
      'Edited a clip and changed the dates setting',
      'Edited a clip',
      'Edited “Tide tables, revised”',
      'First sealed',
    ])
    expect(edited[2]!.versionUid).toBeNull()
    expect(edited[2]!.editedClips).toEqual([
      {
        seedUid: CLIP(1).toLowerCase(),
        title: 'Tide tables, revised',
        properties: [
          { property: 'title', attestationUid: expect.any(String) },
          { property: 'note', attestationUid: expect.any(String) },
        ],
      },
    ])
    // The clips' creation joined the first Publish without naming it an edit.
    expect(edited[3]!.editedClips).toEqual([])
    // A clip edit beside a settings change counts as a change (0278).
    expect(edited[0]!.settingsOnly).toBe(false)
    expect(portfolioChangesSinceFirst(edited)).toBe(3)
  })

  test('several clips edited in one Publish are counted', () => {
    const edited = portfolioPublishesFromChangelogs({
      portfolio: [at(10, 'name', 'Ada')],
      sections: [],
      clips: [
        { seedUid: CLIP(1), entries: [at(5, 'title', 'a'), at(700, 'title', 'b')] },
        { seedUid: CLIP(2), entries: [at(6, 'title', 'c'), at(710, 'title', 'd')] },
      ],
    })
    expect(edited[0]!.label).toBe('Edited 2 clips')
    expect(edited[0]!.editedClips.map((c) => c.seedUid)).toEqual([CLIP(1).toLowerCase(), CLIP(2).toLowerCase()])
  })
})
