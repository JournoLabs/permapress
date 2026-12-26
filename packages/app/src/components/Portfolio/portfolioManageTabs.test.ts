// PortfolioManage's tab and selection rules. Several of these shipped as bugs once.
import { expect, test } from 'bun:test'
import {
  FEATURED_TAB,
  NEW_SECTION_TAB,
  clipStillListed,
  itemKey,
  newSectionLoaded,
  openTabOf,
  sectionOf,
  tabAfterCreate,
} from './portfolioManageTabs'

type Section = { seedLocalId?: string; seedUid?: string; clips: string[] }
const work: Section = { seedLocalId: 's1', seedUid: '0xS1', clips: ['c1', '0xC2'] }
const talks: Section = { seedLocalId: 's2', clips: ['c3'] }
const sections = [work, talks]
const clipIds = (s: Section) => s.clips
const open = (tab: string | null, over: Partial<Parameters<typeof openTabOf<Section>>[0]> = {}) =>
  openTabOf({ tab, sections, hasFeatured: false, newSection: null, ...over })

test('with no tab chosen the first section is open', () => {
  expect(open(null)).toEqual({ onNewTab: false, current: work })
})

test('a tab names its section by local id or uid', () => {
  expect(open('s2').current).toBe(talks)
  expect(open('0xs1').current).toBe(work)
})

test('Featured is open only while it holds something', () => {
  expect(open(FEATURED_TAB, { hasFeatured: true })).toEqual({ onNewTab: false, current: null })
  expect(open(FEATURED_TAB).current).toBe(work)
})

test('a new section’s tab stays open until its item loads, not the first section', () => {
  // Before the create call answers.
  expect(open(NEW_SECTION_TAB, { newSection: { id: null } })).toEqual({ onNewTab: true, current: null })
  // It answered; the item is still loading.
  expect(open('s3', { newSection: { id: 's3' } })).toEqual({ onNewTab: true, current: null })
  // Loaded: its own tab takes over, before `newSection` clears and after.
  const s3: Section = { seedLocalId: 's3', clips: [] }
  const loaded = [...sections, s3]
  expect(open('s3', { sections: loaded, newSection: { id: 's3' } })).toEqual({ onNewTab: false, current: s3 })
  expect(open('s3', { sections: loaded })).toEqual({ onNewTab: false, current: s3 })
})

test('another tab opened while a section is being created shows that section', () => {
  expect(open('s2', { newSection: { id: null } })).toEqual({ onNewTab: false, current: talks })
  expect(open('s2', { newSection: { id: 's3' } })).toEqual({ onNewTab: false, current: talks })
})

test('the new section has loaded once a loaded section has its id', () => {
  expect(newSectionLoaded(null, sections)).toBe(false)
  expect(newSectionLoaded({ id: null }, sections)).toBe(false)
  expect(newSectionLoaded({ id: 's3' }, sections)).toBe(false)
  expect(newSectionLoaded({ id: 's2' }, sections)).toBe(true)
})

test('when the create call answers, only the new section’s tab moves', () => {
  expect(tabAfterCreate(NEW_SECTION_TAB, 's3')).toBe('s3')
  expect(tabAfterCreate('s2', 's3')).toBe('s2')
  // It failed.
  expect(tabAfterCreate(NEW_SECTION_TAB, null)).toBeNull()
  expect(tabAfterCreate('s2', null)).toBe('s2')
})

test('removing the open section: the neighbour opened first stays open, a removed one falls to the first', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((seedLocalId): Section => ({ seedLocalId, clips: [] }))
  // The page opens b before c leaves the list.
  expect(open('b', { sections: [a, b, c] }).current).toBe(b)
  expect(open('b', { sections: [a, b] }).current).toBe(b)
  // Still on c after it left, the page would jump to a.
  expect(open('c', { sections: [a, b] }).current).toBe(a)
})

test('an item keeps its key and its open tab when Publish gives it a uid', () => {
  const draft: Section = { seedLocalId: 's2', clips: [] }
  const published: Section = { ...draft, seedUid: '0xS2' }
  expect(itemKey(published)).toBe(itemKey(draft))
  expect(open(itemKey(draft), { sections: [work, published] }).current).toBe(published)
  expect(itemKey({ seedUid: '0xS2' })).toBe('0xS2')
  expect(itemKey({})).toBe('')
})

test('sectionOf finds the section listing a clip by either id', () => {
  expect(sectionOf(sections, { seedLocalId: 'c3' }, clipIds)).toBe(talks)
  expect(sectionOf(sections, { seedLocalId: 'c2', seedUid: '0xc2' }, clipIds)).toBe(work)
  expect(sectionOf(sections, { seedLocalId: 'c9' }, clipIds)).toBeUndefined()
})

test('a selected clip is still listed while a section or Featured names it', () => {
  expect(clipStillListed(sections, [], { seedLocalId: 'c1' }, clipIds)).toBe(true)
  expect(clipStillListed(sections, ['0xC9'], { seedLocalId: 'c9', seedUid: '0xc9' }, clipIds)).toBe(true)
  expect(clipStillListed(sections, ['c8'], { seedLocalId: 'c9' }, clipIds)).toBe(false)
  // Removed from its section while its sheet is open.
  expect(clipStillListed([{ ...work, clips: ['0xC2'] }, talks], [], { seedLocalId: 'c1' }, clipIds)).toBe(false)
})
