// What the Re-publish tab prints, computed from the server's Re-publish (UX steps 1–6).
process.env.TZ = 'UTC'
import { expect, test } from 'bun:test'
import {
  blockerFact,
  candidateOutcome,
  excludedGroups,
  homeLine,
  needsYouRuns,
  postRows,
  republishBlocksDelete,
  progressCells,
  sameTitleFacts,
  sampleIndexOf,
  stepSummaries,
  statusLine,
  tabLabel,
  tabMode,
  testSuggestions,
} from './republishView'
import { batch, candidate, migration, progress } from './republishTestData'
import type { Migration } from './republishApi'

const NOW = new Date('2026-12-10T16:00:00Z')

test('tab mode is steps before any approval and progress after', () => {
  expect(tabMode(null)).toBe('start')
  expect(tabMode(migration({ status: 'discovering', approvedCount: 0 }))).toBe('steps')
  expect(tabMode(migration({ status: 'ready' }))).toBe('steps')
  expect(tabMode(migration({ status: 'running', approvedCount: 88 }))).toBe('progress')
  expect(tabMode(migration({ status: 'cancelled', approvedCount: 4 }))).toBe('progress')
})

test('one cancelled before any approval is back at the start, and says nothing was published', () => {
  const m = migration({ status: 'cancelled', cancelledAt: '2026-12-10T15:44:00Z' })
  expect(tabMode(m)).toBe('start')
  expect(statusLine(m, NOW).line).toBe('Cancelled Dec 10, 3:44 pm. Nothing was published.')
})

test('a Re-publish in any unfinished state blocks deleting its Auto-publish (0341)', () => {
  const on = (status: Migration['status']) => ({ id: 3, status, pausedReason: null })
  for (const status of ['verifying', 'discovering', 'inspecting', 'ready', 'running', 'paused'] as const) {
    expect(republishBlocksDelete(on(status))).toBe(true)
    // Started on the page, after its Auto-publish was read.
    expect(republishBlocksDelete(null, [migration({ status })])).toBe(true)
  }
  expect(republishBlocksDelete(null)).toBe(false)
  expect(republishBlocksDelete(undefined, [migration({ status: 'done' })])).toBe(false)
  // Cancelled on the tab, before the Auto-publish is read again.
  expect(republishBlocksDelete(on('ready'), [migration({ status: 'cancelled' })])).toBe(false)
  expect(republishBlocksDelete(on('ready'), [migration({ id: 2, status: 'cancelled' })])).toBe(true)
})

test('the tab label says Publishing or Paused while one is in progress', () => {
  expect(tabLabel(null)).toBe('Re-publish')
  expect(tabLabel(migration({ status: 'running', approvedCount: 2 }))).toBe('Re-publish · Publishing')
  expect(tabLabel(migration({ status: 'paused', pausedReason: 'author' }))).toBe('Re-publish · Paused')
  expect(tabLabel(migration({ status: 'done' }))).toBe('Re-publish')
})

test('already published counts toward published of approved', () => {
  const m = migration({
    status: 'running',
    approvedCount: 88,
    progress: progress({ approved: 88, published: 34, alreadyPublished: 1, lastPublishedAt: '2026-12-10T15:44:00Z' }),
  })
  expect(statusLine(m, NOW).line).toBe('Publishing · 35 of 88 published · last published 3:44 pm')
  expect(statusLine(m, NOW).second).toBeUndefined()
  const ahead = migration({ ...m, progress: { ...m.progress, feedAhead: true } })
  expect(statusLine(ahead, NOW).second).toBe('New posts from your feeds publish first, so this slows while they do.')
})

test('each paused reason has its sentence', () => {
  const base = { status: 'paused' as const, approvedCount: 88, pausedAt: '2026-12-12T09:00:00Z' }
  const p = progress({ approved: 88, published: 34 })
  const line = (over: Parameters<typeof migration>[0]) => statusLine(migration({ ...base, progress: p, ...over }), NOW).line
  expect(line({ pausedReason: 'author' })).toBe('Paused · 34 of 88 published. Nothing else publishes until you resume.')
  expect(line({ pausedReason: 'premium_ended' })).toBe(
    "Paused Dec 12: Premium ended. Nothing else publishes until it's back and you resume.",
  )
  expect(line({ pausedReason: 'grant_inactive' })).toBe(
    "Paused: the Auto-publish key isn't active. Set it up again, then resume.",
  )
  expect(line({ pausedReason: 'map_changed' })).toBe('Paused: the map changed. Test a post with the new map, then resume.')
  expect(
    statusLine(migration({ ...base, pausedReason: 'author', progress: { ...p, publishing: 1 } }), NOW, {
      publishingTitle: 'Field day',
    }).line,
  ).toBe('Pausing · finishing "Field day"')
})

test('finished and cancelled lines', () => {
  const done = migration({
    status: 'done',
    approvedCount: 88,
    finishedAt: '2026-12-11T08:40:00Z',
    progress: progress({ approved: 88, published: 86, alreadyPublished: 1, didntPublish: 1 }),
  })
  expect(statusLine(done, NOW).line).toBe("Finished Dec 11, 8:40 am · 87 published (1 by Auto-publish) · 1 didn't publish")
  const cancelled = migration({
    status: 'cancelled',
    approvedCount: 88,
    cancelledAt: '2026-12-10T16:02:00Z',
    progress: progress({ approved: 88, published: 34 }),
  })
  expect(statusLine(cancelled, NOW).line).toBe("Cancelled Dec 10, 4:02 pm · 34 of 88 published. 54 weren't published.")
})

test('progress cells are the four the UX draws', () => {
  expect(
    progressCells(progress({ published: 33, alreadyPublished: 1, waitingTurn: 50, waitingElsewhere: 1, waitingForYou: 2, didntPublish: 1 })),
  ).toEqual([
    { label: 'Published', count: 34 },
    { label: 'Waiting its turn', count: 51 },
    { label: 'Waiting for you', count: 2 },
    { label: "Didn't publish", count: 1 },
  ])
})

test('step summaries name the site, the posts, the choice and the tests', () => {
  const m = migration({
    counts: {
      found: 0,
      inspected: 205,
      excluded: { paywalled: 4, access_unknown: 2, duplicate: 2, outside_when: 1, not_a_post: 11, unreadable: 1 },
      total: 226,
    },
    selection: { mode: 'window', from: '2021-03-09', to: '2023-12-18' },
    selectionCounts: { selected: 88, undated: 4, unknownPicked: 0 },
  })
  const tests = [
    { run: { id: 1, status: 'Tested', error: null }, candidateId: 1, sinceMapChange: true },
    { run: { id: 2, status: 'Tested', error: 'Body came back empty' }, candidateId: 2, sinceMapChange: true },
    { run: { id: 3, status: 'Tested', error: null }, candidateId: 3, sinceMapChange: false },
  ] as never
  const s = stepSummaries(m, tests)
  expect(s.site.fact).toBe('ghost.test · Ghost · linked')
  expect(s.found.fact).toBe('214 posts · 205 public')
  expect(s.which.fact).toBe('88 posts from 2021 to 2023')
  expect(s.test.fact).toBe("Tested 2 · 1 didn't work")
  expect(s.found.open && s.which.open && s.test.open).toBe(true)
  // A post the map would hold is the choice working, not a test that didn't.
  const held = [
    { run: { id: 4, status: 'Tested', error: 'Nobody is assigned to Sam.', heldAuthor: 'Sam' }, candidateId: 4, sinceMapChange: true },
    { run: { id: 5, status: 'Tested', error: null }, candidateId: 5, sinceMapChange: true },
  ] as never
  expect(stepSummaries(m, held).test.fact).toBe('Tested 2')
  const fresh = stepSummaries(
    migration({ status: 'verifying', platform: '', linkBack: { ...m.linkBack, state: 'not_checked' }, counts: { found: 0, inspected: 0, excluded: {}, total: 0 } }),
    [],
  )
  expect(fresh.site.fact).toBe('ghost.test · not linked yet')
  expect(fresh.found.open).toBe(false)
  expect(fresh.which.open).toBe(false)
})

test('excluded groups keep the UX order and leave out zero counts', () => {
  const groups = excludedGroups({ paywalled: 4, duplicate: 2, not_a_post: 11, access_unknown: 0 }, 'Field Notes')
  expect(groups.map((g) => [g.reason, g.count, g.label])).toEqual([
    ['paywalled', 4, 'not public'],
    ['duplicate', 2, 'already on Field Notes'],
    ['not_a_post', 11, "pages that aren't posts"],
  ])
  expect(groups[0].sentence).toBe(
    'For paying or signed-in readers. PermaPress publishes only public posts for now: everything it publishes, anyone can read.',
  )
})

test('only a published outcome is seal-toned', () => {
  const sealed = candidateOutcome(
    candidate(1, { state: 'queued', run: { id: 1, status: 'sealed', seedUid: '0xs' } as never }),
    'Field Notes',
  )
  expect(sealed).toMatchObject({ label: 'Published', tone: 'seal', sentence: 'Live on Field Notes', seedUid: '0xs' })
  const others = [
    candidate(2, { state: 'approved', approvalId: 1 }),
    candidate(3, { state: 'queued', run: { id: 3, status: 'publishing' } as never }),
    candidate(4, { state: 'queued', run: { id: 4, status: 'held', error: '"M. Ruiz" isn\'t on the authors list.' } as never }),
    candidate(5, { state: 'queued', run: { id: 5, status: 'failed', error: 'The page is gone from ghost.test (404).' } as never }),
    candidate(6, {
      state: 'excluded',
      excludedReason: 'duplicate',
      approvalId: 1,
      duplicateOf: { runId: 9, seedUid: '0xd', pipelineId: 9, by: 'auto-publish' },
    }),
  ].map((c) => candidateOutcome(c, 'Field Notes'))
  expect(others.map((o) => o?.label)).toEqual([
    'Waiting its turn',
    'Publishing…',
    'Waiting for you',
    "Didn't publish",
    'Already published',
  ])
  expect(others.every((o) => o?.tone !== 'seal')).toBe(true)
  expect(others[3]?.sentence).toBe('The page is gone from ghost.test (404).')
  expect(others[4]?.sentence).toBe('by Auto-publish')
  expect(candidateOutcome(candidate(7), 'Field Notes')).toBeNull()
})

test('suggestions take oldest, newest, longest, undated and one per held name, at most five', () => {
  const cands = [
    candidate(1),
    candidate(2, { heldName: 'M. Ruiz' }),
    candidate(3, { wordEstimate: 6200 }),
    candidate(4, { heldName: 'M. Ruiz' }),
    candidate(5, { heldName: 'J. Okafor' }),
    candidate(6, { datePublished: null }),
    candidate(7, { heldName: 'guest', datePublished: '2024-11-28T09:00:00+00:00' }),
    candidate(8, { access: 'paywalled', state: 'excluded', excludedReason: 'paywalled', datePublished: '2019-01-01T09:00:00+00:00' }),
  ]
  const picks = testSuggestions(cands, [])
  expect(picks.map((p) => [p.label, p.candidate.id])).toEqual([
    ['The oldest', 1],
    ['The newest', 7],
    ['The longest', 3],
    ['No date', 6],
    ['By "M. Ruiz"', 2],
  ])
  // Already tested posts are skipped: the next oldest stands in.
  const tested = [{ run: { id: 1, status: 'Tested', error: null }, candidateId: 1, sinceMapChange: true }] as never
  expect(testSuggestions(cands, tested)[0]).toMatchObject({ label: 'The oldest', candidate: { id: 2 } })
})

test('a public post with the title of a published Post says so', () => {
  const facts = sameTitleFacts(
    [
      candidate(1, { title: '  Field Day ' }),
      candidate(2, { title: 'Other' }),
      candidate(3, { title: 'Field day', state: 'excluded', excludedReason: 'paywalled' }),
    ],
    [
      { title: 'field day', datePublished: '2026-10-02T09:00:00Z', published: true },
      { title: 'Other', datePublished: '2026-10-03T09:00:00Z', published: false },
    ],
  )
  expect([...facts]).toEqual([[1, 'Same title as a post you published Oct 2.']])
})

test("a found post's place in the sample is the server's order: newest first, no date last", () => {
  const cands = [
    candidate(1, { datePublished: '2021-01-01T00:00:00Z' }),
    candidate(2, { datePublished: null }),
    candidate(3, { datePublished: '2023-01-01T00:00:00Z' }),
    candidate(4, { state: 'excluded', excludedReason: 'paywalled', datePublished: '2024-01-01T00:00:00Z' }),
    candidate(5, { datePublished: '2023-01-01T00:00:00Z' }),
  ]
  expect([3, 5, 1, 2, 4].map((id) => sampleIndexOf(cands, id))).toEqual([0, 1, 2, 3, null])
})

test('approved and queued posts keep their place in the sample', () => {
  const cands = [
    candidate(1, { state: 'approved', datePublished: '2024-01-01T00:00:00Z' }),
    candidate(2, { state: 'queued', datePublished: '2023-01-01T00:00:00Z' }),
    candidate(3, { datePublished: '2022-01-01T00:00:00Z' }),
    candidate(4, { state: 'found', datePublished: '2025-01-01T00:00:00Z' }),
  ]
  expect([1, 2, 3, 4].map((id) => sampleIndexOf(cands, id))).toEqual([0, 1, 2, null])
})

test('the Publish verb waits with one fact per blocker, and grant_inactive alone does not block', () => {
  const m = migration({ site: 'example.com' })
  expect(blockerFact(batch({ blockers: ['needs_test'] }), m)).toBe('Test a post first: the map changed since the last test.')
  expect(blockerFact(batch({ blockers: ['nothing_selected', 'needs_test'] }), m)).toBe('No posts are ticked in Which posts.')
  expect(blockerFact(batch({ blockers: ['paused'] }), m)).toBe('This Re-publish is paused. Resume it, then publish.')
  expect(blockerFact(batch({ blockers: ['grant_inactive'] }), m)).toBeNull()
  expect(blockerFact(batch({ blockers: [] }), m)).toBeNull()
})

const run = (id: number, status: string, createdAt: string, over: Record<string, unknown> = {}) => ({
  id,
  itemKey: `item-${id}`,
  itemTitle: `Post ${id}`,
  status,
  error: null,
  seedUid: null,
  createdAt,
  migrationId: 7,
  ...over,
})

test("Needs you is this Re-publish's held and failed runs, from its posts, oldest first", () => {
  const cands = [
    candidate(1, { state: 'queued', run: run(11, 'failed', '2026-12-10T12:00:00Z') }),
    candidate(2, { state: 'queued', run: run(12, 'held', '2026-12-10T09:00:00Z', { heldAuthor: 'Ana' }) }),
    candidate(3, { state: 'queued', run: run(13, 'sealed', '2026-12-10T08:00:00Z') }),
    candidate(4, { state: 'approved', run: null }),
    candidate(5, { state: 'queued', run: run(12, 'held', '2026-12-10T09:00:00Z', { heldAuthor: 'Ana' }) }),
  ]
  expect(needsYouRuns(cands).map((r) => r.id)).toEqual([12, 11])
})

test('the home line says when the title already names the home, and when it is published first', () => {
  const base = { site: 'ghost.test', publicationName: 'Field Notes' }
  expect(homeLine({ ...base, home: 'source', titleHome: 'publication' })).toEqual({
    needsTitle: true,
    sentence: 'ghost.test stays home for search engines. Field Notes is published first to say so.',
  })
  expect(homeLine({ ...base, home: 'source', titleHome: 'source' })).toEqual({
    needsTitle: false,
    sentence: 'ghost.test stays home for search engines. Field Notes already says so.',
  })
  // The title step ran in this visit: the title names the home now, whatever the row reads.
  expect(homeLine({ ...base, home: 'source', titleHome: 'publication', titlePublished: 'source' })).toEqual({
    needsTitle: false,
    sentence: 'ghost.test stays home for search engines. Field Notes already says so.',
  })
  expect(homeLine({ ...base, home: 'publication', titleHome: 'source', titlePublished: 'source' })).toEqual({
    needsTitle: true,
    sentence: 'Field Notes is home for search engines. Field Notes is published first to say so.',
  })
})

test("All posts: an unpublished post has no seal, and its page isn't linked", () => {
  const uid = `0x${'ab'.repeat(32)}`
  const sealed = candidate(1, {
    approvalId: 1,
    run: { id: 11, itemKey: 'k', itemTitle: 'Run title', status: 'sealed', error: null, seedUid: uid, createdAt: '2026-12-10T14:00:00Z' },
  })
  const [live] = postRows([sealed], 'Field Notes', 'https://permapress.xyz', new Map())
  expect(live).toMatchObject({ outcome: { label: 'Published', tone: 'seal' }, published: true })
  expect(live!.pageUrl).toContain('/posts/run-title-')
  const [gone] = postRows([sealed], 'Field Notes', 'https://permapress.xyz', new Map([[uid, 1_797_000_000]]))
  expect(gone).toMatchObject({
    outcome: { label: 'Unpublished', tone: 'muted', sentence: 'Dec 11, 2026' },
    published: true,
    pageUrl: null,
  })
})

test('All posts: a post another run published links its page, without a seal', () => {
  const uid = `0x${'cd'.repeat(32)}`
  const dup = candidate(2, { approvalId: 1, duplicateOf: { by: 'auto-publish', seedUid: uid } as never })
  const [row] = postRows([dup, candidate(3)], 'Field Notes', 'https://permapress.xyz', new Map())
  expect(row).toMatchObject({ outcome: { label: 'Already published', tone: 'muted' }, published: true })
  expect(row!.pageUrl).toContain('/posts/post-2-')
  expect(postRows([candidate(3)], 'Field Notes', null, new Map())).toEqual([])
})
