import assert from 'node:assert/strict'
import {
  FEATURED_MAX,
  ORPHAN_MIN_AGE_MS,
  addClipToSection,
  collectPortfolioPublishGraph,
  manualOrderAfterMove,
  moveClipToSection,
  moveInList,
  namedIdsInListValues,
  neighbourSection,
  orderByList,
  orphanedDrafts,
  readRelationList,
  removeClipFromPortfolio,
  reorderClip,
  removeSectionFromPortfolio,
  setClipFeatured,
  setRelationList,
  sortSectionClips,
  type ListItem,
  type ListProperty,
  type PortfolioListName,
  type PortfolioStore,
} from '../packages/app/src/helpers/portfolioLists'
import { publishPendingPropertyValuesDiffer } from '../packages/app/src/helpers/publishPendingPropertyValuesDiffer'
import {
  PORTFOLIO_URL_MAX,
  clipStateFact,
  parseAddWork,
  pinnableVersion,
  pinnedPostDate,
  pinnedPostWords,
  pinnedVersionFact,
  postVersionNumber,
  sectionNameIdeas,
  skippedHeading,
  skipReasonFact,
  titleFromSlug,
} from '../packages/app/src/helpers/portfolioWork'
import {
  PORTFOLIO_KINDS,
  PORTFOLIO_VIEWS,
  portfolioHost,
  portfolioKindLabel,
  portfolioViewLabel,
} from '@permapress/imprint'

/* ------------------------------------------------------------------ in-memory items */

type MockProperty = ListProperty & { assignments: unknown[]; saves: number }

type MockItem = ListItem & {
  modelName: string
  props: Partial<Record<PortfolioListName, MockProperty>>
  pending: number
  text: Record<string, string>
  failText?: boolean
}

function property(ids: string[] | undefined, setterIgnoresSameInstance = true): MockProperty {
  let value: unknown = ids === undefined ? undefined : ids
  const p: MockProperty = {
    assignments: [],
    saves: 0,
    get value() {
      return value
    },
    set value(next: unknown) {
      p.assignments.push(next)
      // The SDK setter ignores the array it already holds (ItemProperty.ts:1452).
      if (setterIgnoresSameInstance && next === value) return
      value = next
    },
    save: async () => {
      p.saves += 1
    },
  }
  return p
}

function item(
  modelName: string,
  seedLocalId: string,
  lists: Partial<Record<PortfolioListName, string[]>> = {},
  extra: Partial<Pick<MockItem, 'seedUid' | 'pending' | 'failText'>> = {},
): MockItem {
  const props: MockItem['props'] = {}
  for (const [name, ids] of Object.entries(lists)) props[name as PortfolioListName] = property(ids)
  return { modelName, seedLocalId, props, pending: 0, text: {}, ...extra }
}

function storeOf(items: MockItem[]): PortfolioStore & { created: string[] } {
  const created: string[] = []
  return {
    created,
    field: (owner, name) => {
      const it = owner as MockItem
      return {
        property: it.props[name],
        create: (ids) => {
          created.push(`${it.seedLocalId}.${name}`)
          it.props[name] = property(ids)
          return it.props[name]
        },
      }
    },
    find: async (modelName, id) =>
      items.find((i) => i.modelName === modelName && (i.seedLocalId === id || i.seedUid === id)),
    pendingChangeCount: async (it) => (it as MockItem).pending,
    setText: async (it, propertyName, value) => {
      if ((it as MockItem).failText) throw new Error('order write failed')
      ;(it as MockItem).text[propertyName] = value
    },
  }
}

const ids = (it: MockItem, name: PortfolioListName) => readRelationList({ property: it.props[name], create: () => undefined })

/* ------------------------------------------------------------------ setRelationList */

{
  const p = property(['a'])
  const before = p.value
  await setRelationList({ property: p, create: () => undefined }, ['a', 'b'])
  assert.notEqual(p.value, before, 'assigns a new array')
  assert.deepEqual(p.value, ['a', 'b'])
  assert.equal(p.saves, 1, 'saves')

  // Same contents, still a new instance: the setter would ignore the one it holds.
  const held = p.value
  await setRelationList({ property: p, create: () => undefined }, held as string[])
  assert.notEqual(p.assignments.at(-1), held)
}

{
  const portfolio = item('Portfolio', 'p1')
  const store = storeOf([portfolio])
  await setRelationList(store.field(portfolio, 'featured'), ['c1'])
  assert.deepEqual(store.created, ['p1.featured'], 'creates the row when the item has none')
  assert.deepEqual(ids(portfolio, 'featured'), ['c1'])
}

{
  await assert.rejects(
    setRelationList({ property: undefined, create: () => undefined }, ['a']),
    /Couldn’t create/,
  )
}

/* ------------------------------------------------------------------ insert, move, between sections */

{
  const section = item('PortfolioSection', 's1', { clips: ['c1', 'c2'] })
  const store = storeOf([section])
  await addClipToSection(store, section, { seedLocalId: 'c3' })
  assert.deepEqual(ids(section, 'clips'), ['c3', 'c1', 'c2'], 'new work goes on top')

  await addClipToSection(store, section, { seedLocalId: 'c2' })
  assert.deepEqual(ids(section, 'clips'), ['c2', 'c3', 'c1'], 're-adding moves it to the top, once')

  await moveInList(store, section, 'clips', { seedLocalId: 'c2' }, 2)
  assert.deepEqual(ids(section, 'clips'), ['c3', 'c1', 'c2'])
  await moveInList(store, section, 'clips', { seedLocalId: 'c2' }, 99)
  assert.deepEqual(ids(section, 'clips'), ['c3', 'c1', 'c2'], 'index clamps')
  await moveInList(store, section, 'clips', { seedLocalId: 'c2' }, -4)
  assert.deepEqual(ids(section, 'clips'), ['c2', 'c3', 'c1'])
  await moveInList(store, section, 'clips', { seedLocalId: 'nope' }, 0)
  assert.deepEqual(ids(section, 'clips'), ['c2', 'c3', 'c1'], 'unknown item leaves the list alone')
}

{
  // A published clip is listed by uid; a move finds it by either id.
  const clip = { seedLocalId: 'c1', seedUid: '0xAB' }
  const from = item('PortfolioSection', 's1', { clips: ['c0', '0xab'] })
  const to = item('PortfolioSection', 's2', { clips: ['c9'] })
  const store = storeOf([from, to])
  await moveClipToSection(store, from, to, clip)
  assert.deepEqual(ids(from, 'clips'), ['c0'])
  assert.deepEqual(ids(to, 'clips'), ['0xAB', 'c9'], 'lands on top of the other section')

  await moveClipToSection(store, to, to, clip)
  assert.deepEqual(ids(to, 'clips'), ['0xAB', 'c9'], 'same section is a no-op')
}

/* ------------------------------------------------------------------ Featured */

{
  const portfolio = item('Portfolio', 'p1', { featured: [] })
  const store = storeOf([portfolio])
  for (const id of ['c1', 'c2', 'c3']) {
    const r = await setClipFeatured(store, portfolio, { seedLocalId: id }, true)
    assert.equal(r.ok, true)
  }
  assert.equal(FEATURED_MAX, 3)
  const fourth = await setClipFeatured(store, portfolio, { seedLocalId: 'c4' }, true)
  assert.deepEqual(fourth, { ok: false, reason: 'full' }, 'a fourth is refused')
  assert.deepEqual(ids(portfolio, 'featured'), ['c1', 'c2', 'c3'])

  const again = await setClipFeatured(store, portfolio, { seedLocalId: 'c2' }, true)
  assert.equal(again.ok, true, 'featuring a featured clip at the limit is fine')
  assert.deepEqual(ids(portfolio, 'featured'), ['c1', 'c2', 'c3'])

  await setClipFeatured(store, portfolio, { seedLocalId: 'c1' }, false)
  assert.deepEqual(ids(portfolio, 'featured'), ['c2', 'c3'])
  const now = await setClipFeatured(store, portfolio, { seedLocalId: 'c4' }, true)
  assert.equal(now.ok, true)
  assert.deepEqual(ids(portfolio, 'featured'), ['c2', 'c3', 'c4'])
}

/* ------------------------------------------------------------------ Remove from portfolio */

{
  const portfolio = item('Portfolio', 'p1', { sections: ['s1', 's2'], featured: ['c1', 'c2'] })
  const s1 = item('PortfolioSection', 's1', { clips: ['c1', 'c3'] })
  const s2 = item('PortfolioSection', 's2', { clips: ['c4'] })
  const store = storeOf([portfolio, s1, s2])
  const draft = { seedLocalId: 'c1' }

  const removal = await removeClipFromPortfolio(store, portfolio, [s1, s2], draft)
  assert.deepEqual(ids(s1, 'clips'), ['c3'])
  assert.deepEqual(ids(portfolio, 'featured'), ['c2'])
  assert.equal(s2.props.clips!.saves, 0, 'lists without the clip are not written')

  await removal.undo()
  assert.deepEqual(ids(s1, 'clips'), ['c1', 'c3'], 'Undo puts it back where it was')
  assert.deepEqual(ids(portfolio, 'featured'), ['c1', 'c2'])

  const deleted: string[] = []
  const softDelete = async (c: ListItem) => {
    deleted.push(c.seedLocalId!)
  }
  assert.equal(await removal.settle(softDelete), false, 'listed again after Undo: kept')

  const again = await removeClipFromPortfolio(store, portfolio, [s1, s2], draft)
  assert.equal(await again.settle(softDelete), true)
  assert.deepEqual(deleted, ['c1'], 'a never-published clip is soft-deleted once Undo has passed')

  const published = { seedLocalId: 'c3', seedUid: '0x03' }
  const kept = await removeClipFromPortfolio(store, portfolio, [s1, s2], published)
  assert.deepEqual(ids(s1, 'clips'), [])
  assert.equal(await kept.settle(softDelete), false, 'a published clip is never deleted')
  assert.deepEqual(deleted, ['c1'])
}

/* ------------------------------------------------------------------ order */

{
  const a = { seedLocalId: 'a', seedUid: '0xaa' }
  const b = { seedLocalId: 'b' }
  const c = { seedLocalId: 'c' }
  assert.deepEqual(orderByList(['b', '0xAA', 'missing', 'c', 'b'], [a, b, c]), [b, a, c])

  const date: Record<string, string | undefined> = { a: '2024-03-01', b: undefined, c: '2025-01-15' }
  const byDate = (x: { seedLocalId: string }) => date[x.seedLocalId]
  assert.deepEqual(sortSectionClips([a, b, c], 'date', byDate), [c, a, b], 'date: newest first, undated last')
  assert.deepEqual(sortSectionClips([a, b, c], 'manual', byDate), [a, b, c], 'manual: list order')

  // Work added since the last Publish is a draft: on top, in list (added) order (0197).
  const isNew = (x: { seedLocalId: string; seedUid?: string }) => !x.seedUid
  const d = { seedLocalId: 'd', seedUid: '0xdd' }
  date.d = '2026-01-01'
  assert.deepEqual(
    sortSectionClips([d, b, a, c], 'date', byDate, isNew),
    [b, c, d, a],
    'date: drafts first as listed, then published newest first',
  )
  assert.deepEqual(sortSectionClips([d, b, a], 'manual', byDate, isNew), [d, b, a], 'manual ignores isNew')
}

/* ------------------------------------------------------------------ manual order after a move */

{
  const a = { seedLocalId: 'a' }
  const b = { seedLocalId: 'b', seedUid: '0xbb' }
  const c = { seedLocalId: 'c' }
  // The author sees c, a, b (date order) and drags b to the top: the list becomes what they saw.
  assert.deepEqual(manualOrderAfterMove([c, a, b], b, 0), ['0xbb', 'c', 'a'])
  assert.deepEqual(manualOrderAfterMove([c, a, b], c, 1), ['a', 'c', '0xbb'], 'Move down')
}

/* ------------------------------------------------------------------ reorder */

{
  // Shown by date as c, a, b; dragging b to the top stores that order and turns the order manual.
  const section = item('PortfolioSection', 's1', { clips: ['a', 'b', 'c'] })
  const store = storeOf([section])
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ seedLocalId: id }))
  await reorderClip(store, section, [c!, a!, b!], b!, 0)
  assert.deepEqual(ids(section, 'clips'), ['b', 'c', 'a'])
  assert.equal(section.text.order, 'manual')
}

{
  const section = item('PortfolioSection', 's1', { clips: ['a', 'b', 'c'] }, { failText: true })
  const store = storeOf([section])
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ seedLocalId: id }))
  await assert.rejects(reorderClip(store, section, [a!, b!, c!], c!, 0), /order write failed/)
  assert.deepEqual(ids(section, 'clips'), ['a', 'b', 'c'], 'a failed order write puts the list back')
  assert.equal(section.text.order, undefined)
}

/* ------------------------------------------------------------------ Remove section */

{
  const s1 = item('PortfolioSection', 's1', { clips: ['c1'] })
  const s2 = item('PortfolioSection', 's2', { clips: ['c2', 'c3'] })
  const s3 = item('PortfolioSection', 's3', { clips: [] }, { seedUid: '0xs3' })
  assert.equal(neighbourSection([s1, s2, s3], s2), s1, 'left neighbour')
  assert.equal(neighbourSection([s1, s2, s3], s1), s2, 'first section: right neighbour')
  assert.equal(neighbourSection([s1], { seedLocalId: 'x' }), undefined)

  const portfolio = item('Portfolio', 'p1', { sections: ['s1', 's2', '0xs3'] })
  const store = storeOf([portfolio, s1, s2, s3])
  const result = await removeSectionFromPortfolio(store, portfolio, [s1, s2, s3], s2)
  assert.equal(result.ok, true)
  if (!result.ok) throw new Error('unreachable')
  assert.deepEqual(ids(portfolio, 'sections'), ['s1', '0xs3'])
  assert.deepEqual(ids(s1, 'clips'), ['c1', 'c2', 'c3'], 'its clips go to the end of the neighbour')
  assert.equal(result.removal.movedCount, 2)

  await result.removal.undo()
  assert.deepEqual(ids(portfolio, 'sections'), ['s1', 's2', '0xs3'], 'Undo puts it back where it was')
  assert.deepEqual(ids(s1, 'clips'), ['c1'], 'and the neighbour as it was')

  const deleted: string[] = []
  const softDelete = async (x: ListItem) => {
    deleted.push(x.seedLocalId!)
  }
  assert.equal(await result.removal.settle(softDelete), false, 'listed again after Undo: kept')

  const again = await removeSectionFromPortfolio(store, portfolio, [s1, s2, s3], s2)
  if (!again.ok) throw new Error('unreachable')
  assert.equal(await again.removal.settle(softDelete), true)
  assert.deepEqual(deleted, ['s2'], 'a never-published section is soft-deleted once Undo has passed')

  const writesBefore = s1.props.clips!.assignments.length
  const published = await removeSectionFromPortfolio(store, portfolio, [s1, s3], s3)
  if (!published.ok) throw new Error('unreachable')
  assert.equal(published.removal.movedCount, 0)
  assert.equal(s1.props.clips!.assignments.length, writesBefore, 'an empty section moves nothing')
  assert.equal(await published.removal.settle(softDelete), false, 'a published section is never deleted')

  assert.deepEqual(
    await removeSectionFromPortfolio(store, portfolio, [s1], s1),
    { ok: false, reason: 'last' },
    'a portfolio keeps one section',
  )
}

{
  // A clip already in the neighbour is not listed twice.
  const s1 = item('PortfolioSection', 's1', { clips: ['c1', '0xAB'] })
  const s2 = item('PortfolioSection', 's2', { clips: ['0xab', 'c2'] })
  const portfolio = item('Portfolio', 'p1', { sections: ['s1', 's2'] })
  const store = storeOf([portfolio, s1, s2])
  await removeSectionFromPortfolio(store, portfolio, [s1, s2], s2)
  assert.deepEqual(ids(s1, 'clips'), ['c1', '0xAB', 'c2'])
}

/* ------------------------------------------------------------------ the orphan sweep */

{
  const now = 1_000_000_000_000
  const old = now - ORPHAN_MIN_AGE_MS - 1
  const named = namedIdsInListValues(['["c1","0xAA"]', ['C2'], null, 'c7', '[]'])
  assert.deepEqual([...named].sort(), ['0xaa', 'c1', 'c2', 'c7'], 'JSON strings, arrays and single ids, lowercased')
  // G02-08: an old device's `String(array)` row and a local-id ref still name their drafts.
  const legacy = namedIdsInListValues(['c8,c9', [{ seedLocalId: 'c10' }]])
  assert.deepEqual([...legacy].sort(), ['c10', 'c8', 'c9'], 'comma lists and local-id refs')

  const clips = [
    { seedLocalId: 'c1', createdAt: old }, // named
    { seedLocalId: 'c2', createdAt: old }, // named, other case
    { seedLocalId: 'c3', createdAt: old }, // orphan
    { seedLocalId: 'c4', createdAt: now - 1000 }, // orphan, but too new
    { seedLocalId: 'c5', seedUid: '0x05', createdAt: old }, // published: never swept
    { seedLocalId: 'c6' }, // no createdAt: kept
  ]
  assert.deepEqual(
    orphanedDrafts(clips, named, now).map((c) => c.seedLocalId),
    ['c3'],
    'only old, unnamed, never-published drafts',
  )
}

/* ------------------------------------------------------------------ Add work (before fetching) */

{
  const parsed = parseAddWork(
    [
      'https://harborledger.example/2025/06/tidewater-pensions',
      '',
      '  www.fieldandfathom.example/2026/sea-wall  ',
      'https://harborledger.example/2025/06/tidewater-pensions/',
      'https://harborledger.example/2025/08/port-audit#comments',
      'not a link',
      'ftp://files.example/a.pdf',
      `https://long.example/${'x'.repeat(PORTFOLIO_URL_MAX)}`,
    ].join('\n'),
    ['https://HarborLedger.example/2025/08/port-audit'],
  )
  assert.deepEqual(parsed.urls, [
    'https://harborledger.example/2025/06/tidewater-pensions',
    'https://www.fieldandfathom.example/2026/sea-wall',
  ])
  assert.equal(parsed.duplicates.length, 2, 'pasted twice, and already in the portfolio (case, slash, hash ignored)')
  assert.deepEqual(parsed.notLinks, ['not a link', 'ftp://files.example/a.pdf'])
  assert.equal(parsed.tooLong.length, 1)
  assert.deepEqual(
    parsed.skipped.map((s) => s.reason),
    ['repeated', 'inPortfolio', 'notLink', 'notLink', 'tooLong'],
    'every line not added, in order, with why',
  )
  assert.equal(parsed.skipped[0]!.line, 'https://harborledger.example/2025/06/tidewater-pensions/', 'as pasted, trimmed')
  assert.equal(skipReasonFact('tooLong'), `Longer than ${PORTFOLIO_URL_MAX} characters.`)
  assert.deepEqual(parseAddWork('https://a.example/x', []).skipped, [])
  assert.equal(skippedHeading(0, 1), 'This line wasn’t added.')
  assert.equal(skippedHeading(3, 2), 'Added 3 links. These 2 lines weren’t added.')
  assert.equal(skippedHeading(1, 1), 'Added one link. This line wasn’t added.')
}

{
  // A host without a scheme gets https:// (0268).
  const parsed = parseAddWork(
    [
      'harborledger.example',
      'Field-And-Fathom.co.uk/2026/sea-wall?ref=x',
      'news.example.com:8080/a',
      'café.example/menu',
      'localhost:3000/x',
      'writer@harborledger.example',
      'harborledger',
      'harbor ledger.example',
      '-bad.example',
      'example.123',
      'mailto:writer@harborledger.example',
    ].join('\n'),
    [],
  )
  assert.deepEqual(parsed.urls, [
    'https://harborledger.example/',
    'https://field-and-fathom.co.uk/2026/sea-wall?ref=x',
    'https://news.example.com:8080/a',
    'https://xn--caf-dma.example/menu',
  ])
  assert.deepEqual(parsed.notLinks, [
    'localhost:3000/x',
    'writer@harborledger.example',
    'harborledger',
    'harbor ledger.example',
    '-bad.example',
    'example.123',
    'mailto:writer@harborledger.example',
  ])
}

{
  assert.equal(titleFromSlug('https://harborledger.example/2025/06/tidewater-pensions'), 'Tidewater pensions')
  assert.equal(titleFromSlug('https://a.example/news/who_owns-the-sea-wall.html'), 'Who owns the sea wall')
  assert.equal(titleFromSlug('https://a.example/story/2025/06/14/'), 'Story', 'numeric segments are skipped')
  assert.equal(titleFromSlug('https://www.northline.example/'), 'northline.example', 'no slug: the host')
  assert.equal(titleFromSlug('https://a.example/caf%C3%A9-society'), 'Café society')
  assert.equal(portfolioHost('https://www.Example.org/a'), 'example.org')
  assert.equal(portfolioHost('nope'), '')
}

{
  assert.deepEqual(
    sectionNameIdeas(['Reporting', ' video ', '']),
    ['Features', 'Essays', 'Columns', 'Photography', 'Radio', 'Selected work'],
    'ideas drop out once used',
  )
  assert.equal(portfolioKindLabel('page'), 'Article')
  assert.equal(portfolioKindLabel('audio'), 'Episode')
  assert.equal(portfolioKindLabel('site'), 'Site')
  assert.equal(portfolioKindLabel(undefined), 'Article')
  assert.deepEqual(PORTFOLIO_KINDS.map((k) => k.value), ['page', 'site', 'image', 'video', 'audio', 'document', 'post'])
  assert.deepEqual(PORTFOLIO_VIEWS.map(portfolioViewLabel), ['List', 'Grid', 'Gallery'])
  assert.equal(portfolioViewLabel(undefined), 'List')
  const formatDate = (iso: string) => `on ${iso}`
  assert.equal(clipStateFact({ url: 'https://a.example', formatDate }), 'Link only')
  assert.equal(clipStateFact({ url: 'https://a.example', copy: 'x', savedAt: '2026-10-01', formatDate }), 'Copy saved on 2026-10-01')
  assert.equal(clipStateFact({ file: 'f', kind: 'audio', formatDate }), 'File kept', 'a dropped file has no date')
  assert.equal(clipStateFact({ image: 'i', kind: 'image', formatDate }), 'File kept', 'a dropped photo is its image')
  assert.equal(clipStateFact({ url: 'https://a.example/x.pdf', file: 'f', kind: 'document', savedAt: '2026-10-01', formatDate }), 'Copy saved on 2026-10-01', 'a fetched file is a copy we took')
  assert.equal(clipStateFact({ url: 'https://a.example', file: 'f', formatDate }), 'PDF kept as the copy', 'a PDF dropped on a page')
  assert.equal(clipStateFact({ url: 'https://a.example', image: 'og', formatDate }), 'Link only', 'a page’s image is not its copy')
  assert.equal(clipStateFact({ url: 'https://a.example', kind: 'site', image: 'icon', formatDate }), 'Link only', 'a site is a link only (0210)')
  assert.equal(clipStateFact({ url: 'https://a.example', kind: 'site', file: 'f', formatDate }), 'File kept', 'until the author drops a file')
  assert.equal(clipStateFact({ formatDate }), '')
}

/* ------------------------------------------------------------------ ordered diff */

{
  const differs = publishPendingPropertyValuesDiffer
  for (const name of ['sections', 'clips', 'featured', 'sectionPortfolioSectionIds', 'clipPortfolioClipIds', 'featuredPortfolioClipIds']) {
    assert.equal(differs('["a","b"]', '["b","a"]', name), true, `${name}: a reorder is a change`)
    assert.equal(differs('["a","b"]', '["a","b"]', name), false, `${name}: same order is not`)
    assert.equal(differs('[]', null, name), false, `${name}: empty is empty`)
  }
  for (const name of ['admins', 'staff', 'authors', 'adminIdentityIds', 'staffIdentityIds', 'authorIdentityIds', 'links']) {
    assert.equal(differs('["a","b"]', '["b","a"]', name), false, `${name}: compared as a set`)
    assert.equal(differs('["a","b"]', '["a"]', name), true, `${name}: membership still counts`)
  }
}

/* ------------------------------------------------------------------ the dirty-children walk */

{
  const portfolio = item('Portfolio', 'p1', { sections: ['0xs1', 's2'], featured: ['0xc1', 'c9'] }, { seedUid: '0xp1' })
  const s1 = item('PortfolioSection', 's1', { clips: ['0xc1', 'c2'] }, { seedUid: '0xs1', pending: 1 })
  const s2 = item('PortfolioSection', 's2', { clips: ['0xc3'] })
  const c1 = item('PortfolioClip', 'c1', {}, { seedUid: '0xc1', pending: 2 })
  const c2 = item('PortfolioClip', 'c2', {}, { pending: 4 })
  const c3 = item('PortfolioClip', 'c3', {}, { seedUid: '0xc3', pending: 0 })
  const c9 = item('PortfolioClip', 'c9', {}, { seedUid: '0xc9', pending: 1 })
  const store = storeOf([portfolio, s1, s2, c1, c2, c3, c9])

  const graph = await collectPortfolioPublishGraph(store, portfolio)
  assert.deepEqual(graph.sections.map((s) => s.seedLocalId), ['s1', 's2'])
  assert.deepEqual(graph.clips.map((c) => c.seedLocalId), ['c1', 'c2', 'c3', 'c9'], 'each clip once, Featured included')
  assert.deepEqual(
    graph.editedPublished.map((i) => i.seedLocalId),
    ['s1', 'c1', 'c9'],
    'published with edits only: drafts publish with the portfolio, unedited ones are skipped',
  )
  assert.equal(graph.editedPublishedChangeCount, 4)
}

{
  const portfolio = item('Portfolio', 'p1', { sections: ['gone'] })
  const graph = await collectPortfolioPublishGraph(storeOf([portfolio]), portfolio)
  assert.deepEqual(graph, { sections: [], clips: [], editedPublished: [], editedPublishedChangeCount: 0 }, 'missing items are skipped')
}

{
  const portfolio = item('Portfolio', 'p1', { sections: ['s1'] })
  const s1 = item('PortfolioSection', 's1', { clips: ['0xc1', '0xc2'] }, { seedUid: '0xs1', pending: 1 })
  const c1 = item('PortfolioClip', 'c1', {}, { seedUid: '0xc1', pending: 1 })
  const c2 = item('PortfolioClip', 'c2', {}, { seedUid: '0xc2', pending: 1 })
  const store = storeOf([portfolio, s1, c1, c2])
  const counted: string[] = []
  const controller = new AbortController()
  const counting: PortfolioStore = {
    ...store,
    pendingChangeCount: async (it) => {
      counted.push(it.seedLocalId ?? '')
      controller.abort(new Error('superseded'))
      return store.pendingChangeCount(it)
    },
  }
  await assert.rejects(collectPortfolioPublishGraph(counting, portfolio, controller.signal), /superseded/)
  assert.deepEqual(counted, ['s1'], 'an abort stops the walk before its next read')

  const aborted = AbortSignal.abort(new Error('before'))
  await assert.rejects(collectPortfolioPublishGraph(store, portfolio, aborted), /before/, 'an aborted signal reads nothing')
}

/* ------------------------------------------------------------------ your posts */

{
  const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`
  const formatDate = (iso: string) => `on ${iso}`
  const rows = [
    { localId: 'v3', uid: undefined, createdAt: 300 }, // a draft version: never pinned
    { localId: 'v2', uid: uid(2), attestationCreatedAt: 200, createdAt: 190 },
    { localId: 'v1', uid: uid(1), attestationCreatedAt: 100, createdAt: 90 },
    { localId: 'v0', uid: `0x${'0'.repeat(64)}`, createdAt: 50 }, // zero bytes32 is not attested
  ]
  const pin = pinnableVersion(rows)
  assert.equal(pin?.uid, uid(2), 'the newest attested version')
  assert.equal(pin?.number, 2, 'numbered among attested versions, oldest first')
  assert.equal(pin?.row.localId, 'v2')
  assert.equal(postVersionNumber(rows, uid(1)), 1)
  assert.equal(postVersionNumber([{ uid: uid(0xabc) }], uid(0xabc).toUpperCase().replace('0X', '0x')), 1, 'uids compare without case')
  assert.equal(postVersionNumber(rows, uid(9)), null, 'a version this device doesn’t hold has no number')

  const revoked = [
    { uid: uid(1), attestationCreatedAt: 100 },
    { uid: uid(2), attestationCreatedAt: 200, revokedAt: 250 },
  ]
  assert.deepEqual(
    { uid: pinnableVersion(revoked)?.uid, number: pinnableVersion(revoked)?.number },
    { uid: uid(1), number: 1 },
    'a revoked version is skipped but still counted',
  )
  assert.equal(postVersionNumber(revoked, uid(2)), 2)
  assert.equal(pinnableVersion([{ uid: uid(1), revokedAt: 5 }]), null, 'an Unpublished post isn’t offered')
  assert.equal(pinnableVersion([{ uid: null, createdAt: 1 }]), null, 'a draft post isn’t offered')

  assert.equal(pinnedVersionFact(3), 'Version 3 pinned')
  assert.equal(pinnedVersionFact(null), 'Version pinned', 'no number is guessed')
  assert.equal(
    clipStateFact({ kind: 'post', post: uid(7), postVersionNumber: 2, formatDate }),
    'Version 2 pinned',
    'a post needs no copy',
  )
  assert.equal(clipStateFact({ kind: 'post', formatDate }), '', 'kind post without a post is not a pin')

  const words = pinnedPostWords(
    [
      { propertyName: 'title', propertyValue: 'Draft edit', uid: null, versionLocalId: 'v2', createdAt: 400 },
      { propertyName: 'title', propertyValue: 'Second', uid: uid(20), versionUid: uid(2), attestationCreatedAt: 200 },
      { propertyName: 'title', propertyValue: 'Second, patched', uid: uid(21), versionUid: uid(2), attestationCreatedAt: 220 },
      { propertyName: 'title', propertyValue: 'Revoked', uid: uid(22), versionUid: uid(2), attestationCreatedAt: 230, revokedAt: 240 },
      { propertyName: 'title', propertyValue: 'First', uid: uid(10), versionUid: uid(1), attestationCreatedAt: 100 },
      { propertyName: 'summary', propertyValue: 'By local id', uid: uid(23), versionLocalId: 'v2', attestationCreatedAt: 210 },
      { propertyName: 'datePublished', propertyValue: '2026-09-01', uid: uid(11), versionUid: uid(1), attestationCreatedAt: 100 },
    ],
    { uid: uid(2), localId: 'v2' },
  )
  assert.deepEqual(
    words,
    { title: 'Second, patched', summary: 'By local id', datePublished: '', slug: '' },
    'the version’s newest live attested rows; drafts and other versions are not it',
  )
  const patchedRows = [
    { propertyName: 'title', propertyValue: 'As pinned', uid: uid(30), versionUid: uid(3), attestationCreatedAt: 300 },
    { propertyName: 'summary', propertyValue: 'Pinned summary', uid: uid(31), versionUid: uid(3), attestationCreatedAt: 300 },
    { propertyName: 'title', propertyValue: 'Patched after the pin', uid: uid(32), versionUid: uid(3), attestationCreatedAt: 360 },
    { propertyName: 'slug', propertyValue: 'added-after', uid: uid(33), versionUid: uid(3), attestationCreatedAt: 370 },
  ]
  assert.deepEqual(
    pinnedPostWords(patchedRows, { uid: uid(3), asOf: 350 }),
    { title: 'As pinned', summary: 'Pinned summary', datePublished: '', slug: '' },
    'as of the pin, a later patch onto the pinned version doesn’t show (0211)',
  )
  assert.equal(
    pinnedPostWords(patchedRows, { uid: uid(3), asOf: 360 }).title,
    'Patched after the pin',
    'a row attested at the pin time is in',
  )
  assert.equal(
    pinnedPostWords(patchedRows, { uid: uid(3), asOf: null }).title,
    'Patched after the pin',
    'an unpublished clip reads the version as it stands, as the site will after Publish',
  )
  assert.equal(
    pinnedPostWords(
      [{ propertyName: 'title', propertyValue: 'Revoked', uid: uid(40), versionUid: uid(4), attestationCreatedAt: 400, revokedAt: 410 }],
      { uid: uid(4) },
    ).title,
    '',
    'a revoked row drops out, as from the site’s read; it is not a fallback (0211)',
  )
  assert.equal(pinnedPostDate({ datePublished: '2026-09-01' }, 1), '2026-09-01')
  assert.equal(pinnedPostDate({ datePublished: '' }, Date.UTC(2026, 9, 3, 12)), '2026-10-03', 'else the day it was attested')
  assert.equal(pinnedPostDate({ datePublished: '' }, null), '')
}

console.log('test-portfolio-lists: ok')
