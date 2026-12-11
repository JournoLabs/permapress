import { describe, expect, test } from 'bun:test'
import { bodyBlocks, diffPost } from './postDiff'
import { earlierVersionsShown } from './earlierVersions'
import {
  changesSinceFirst,
  findPublish,
  publishChangeLabel,
  publishesFromChangelog,
  publishSegment,
} from './postHistory'

const V1 = '0x' + 'a'.repeat(64)
const V2 = '0x' + 'b'.repeat(64)
const entry = (at: number, versionUid: string, property: string, nextValue: unknown = 'x') => ({
  at,
  versionUid,
  property,
  attestationUid: `0x${property}${at}`,
  nextValue,
})

describe('publishesFromChangelog', () => {
  test('one Publish spans a few seconds', () => {
    const rows = publishesFromChangelog([
      entry(100, V1, 'slug'),
      entry(101, V1, 'title'),
      entry(102, V1, 'html', '0xh1'),
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]!.at).toBe(102)
    expect(rows[0]!.htmlSeedUid).toBe('0xh1')
  })

  test('a patch keeps the version uid and is its own row, newest first', () => {
    const rows = publishesFromChangelog([entry(100, V1, 'html', '0xh1'), entry(428, V1, 'html', '0xh2')])
    expect(rows.map((r) => r.at)).toEqual([428, 100])
    expect(rows[0]!.sharesVersion).toBe(true)
    expect(rows[1]!.sharesVersion).toBe(false)
  })

  test('a repeated property splits a Publish inside the gap', () => {
    expect(publishesFromChangelog([entry(100, V1, 'title'), entry(110, V1, 'title')])).toHaveLength(2)
  })

  test('a new Version splits a Publish inside the gap', () => {
    expect(publishesFromChangelog([entry(100, V1, 'title'), entry(110, V2, 'summary')])).toHaveLength(2)
  })

  test('a Publish that left the body alone keeps the body before it', () => {
    const rows = publishesFromChangelog([entry(100, V1, 'html', '0xh1'), entry(500, V1, 'title')])
    expect(rows[0]!.htmlSeedUid).toBe('0xh1')
  })

  test('camelCase and snake_case name one property', () => {
    const rows = publishesFromChangelog([entry(100, V1, 'importUrl'), entry(101, V1, 'title')])
    expect(rows[0]!.properties[0]!.property).toBe('import_url')
  })
})

test('a row names what changed', () => {
  const [patch, first] = publishesFromChangelog([
    entry(100, V1, 'html'),
    entry(500, V1, 'title'),
    entry(501, V1, 'html'),
    entry(502, V1, 'storage_transaction_id'),
  ])
  expect(publishChangeLabel(patch!, false)).toBe('Changed the title and body')
  expect(publishChangeLabel(first!, true)).toBe('First sealed')
})

test('a route segment finds its Publish and the one before', () => {
  const history = publishesFromChangelog([entry(100, V1, 'html'), entry(500, V1, 'html')])
  const found = findPublish(history, publishSegment(history[0]!))
  expect(found?.current).toBe(true)
  expect(found?.previous?.at).toBe(100)
  expect(findPublish(history, publishSegment(history[1]!))?.previous).toBeNull()
  expect(findPublish(history, 'nope-1')).toBeNull()
})

describe('diffPost', () => {
  const head = { title: 'T', summary: '' }

  test('a changed paragraph is two rows, marked by word', () => {
    const { rows, added, removed } = diffPost(
      { ...head, body: '<p>The migration began in March.</p>' },
      { ...head, body: '<p>The migration began in April.</p>' },
    )
    expect(rows.map((r) => r.kind)).toEqual(['del', 'add'])
    expect(added).toBe(1)
    expect(removed).toBe(1)
    const del = rows[0]!
    expect(del.kind === 'del' && del.segments).toEqual([
      { text: 'The migration began in ', changed: false },
      { text: 'March.', changed: true },
    ])
  })

  test('an unchanged paragraph is a same row; an added one is one row', () => {
    const { rows } = diffPost(
      { ...head, body: '<p>One.</p>' },
      { ...head, body: '<p>One.</p><p>Two more.</p>' },
    )
    expect(rows.map((r) => r.kind)).toEqual(['same', 'add'])
  })

  test('title and summary lead, labelled', () => {
    const { rows } = diffPost(
      { title: 'Old', summary: '', body: '<p>Same.</p>' },
      { title: 'New', summary: 'Added', body: '<p>Same.</p>' },
    )
    expect(rows.slice(0, 3).map((r) => (r.kind === 'same' ? null : r.label))).toEqual(['Title', 'Title', 'Summary'])
  })

  test('no change is no marked row', () => {
    const { rows, added, removed } = diffPost({ ...head, body: '<p>A</p>' }, { ...head, body: '<p>A</p>' })
    expect(rows.every((r) => r.kind === 'same')).toBe(true)
    expect(added + removed).toBe(0)
  })
})

test('blocks read lists, quotes and images in order', () => {
  expect(
    bodyBlocks('<h2>Head</h2><ul><li>One</li><li>Two</li></ul><figure><img src="a" alt="Dock"><figcaption>C</figcaption></figure>').map((b) => b.text),
  ).toEqual(['Head', 'One', 'Two', '[Image: Dock]', 'C'])
})

test('a link target swapped behind the same words is a change', () => {
  const { rows } = diffPost(
    { title: 'T', summary: '', body: '<p>See <a href="https://a.example">the filing</a>.</p>' },
    { title: 'T', summary: '', body: '<p>See <a href="https://b.example">the filing</a>.</p>' },
  )
  expect(rows.map((r) => r.kind)).toEqual(['del', 'add'])
  const add = rows[1]!
  expect(add.kind === 'add' && add.segments.filter((s) => s.changed).map((s) => s.text.trim())).toEqual([
    'https://b.example).',
  ])
})

test('an unchanged paragraph prints its words without its links', () => {
  const body = '<p>See <a href="https://a.example">the filing</a>.</p>'
  expect(diffPost({ title: 'T', summary: '', body }, { title: 'T', summary: '', body }).rows).toEqual([
    { kind: 'same', text: 'See the filing.' },
  ])
})

describe('earlierVersionsShown', () => {
  test('shown with nothing said', () => expect(earlierVersionsShown({})).toBe(true))
  test('the title sets the default', () => {
    expect(earlierVersionsShown({}, { earlierVersions: 'hidden' })).toBe(false)
  })
  test('the post wins', () => {
    expect(earlierVersionsShown({ earlierVersions: 'shown' }, { earlierVersions: 'hidden' })).toBe(true)
    expect(earlierVersionsShown({ earlierVersions: 'hidden' }, { earlierVersions: 'shown' })).toBe(false)
  })
  test('inherit and unknown values fall through', () => {
    expect(earlierVersionsShown({ earlierVersions: 'inherit' }, { earlierVersions: 'hidden' })).toBe(false)
    expect(earlierVersionsShown({ earlier_versions: 'hidden' })).toBe(false)
  })
})

test('choosing to hide versions is not a change to the post', () => {
  const history = publishesFromChangelog([
    entry(100, V1, 'html'),
    entry(500, V1, 'html'),
    entry(900, V1, 'earlierVersions', 'hidden'),
  ])
  expect(history).toHaveLength(3)
  expect(changesSinceFirst(history)).toBe(1)
  expect(publishChangeLabel(history[0]!, false)).toBe('Changed the earlier versions setting')
})
