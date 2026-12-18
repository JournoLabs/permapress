// 0258: a hidden history drops the rows and links, and still says the post changed.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { portfolioPublishesFromChangelogs, publishesFromChangelog } from '@permapress/imprint'
import RecordPanel, { PortfolioRecordPanel } from './RecordPanel'

const VERSION = '0x' + 'a'.repeat(64)
const entry = (at: number, property: string) => ({
  at,
  versionUid: VERSION,
  property,
  attestationUid: `0x${at}${'b'.repeat(60)}`,
  nextValue: 'x',
})
const history = publishesFromChangelog([entry(1791574689, 'html'), entry(1791575016, 'html'), entry(1791579000, 'html')])
const post = { seedUid: '0x' + 'c'.repeat(64), data: {}, timeCreated: 1791574689 }

test('shown: every Publish is a row, with its links', () => {
  const html = renderToStaticMarkup(<RecordPanel post={post} history={history} path="/posts/a" />)
  expect(html).toContain('/changes')
  expect(html).toContain('Read this version')
  expect(html).not.toContain('not shown on this site')
})

test('hidden: one row, no version links, and the fact of the changes', () => {
  const html = renderToStaticMarkup(
    <RecordPanel post={post} history={history} path="/posts/a" earlierVersionsShown={false} />,
  )
  expect(html).not.toContain('/v/')
  expect(html.match(/record-row/g)?.length).toBe(3) // the current row (twice in its class) and the line
  expect(html).toContain('Changed 2 times since')
  expect(html).toContain('Their attestations stay public.')
})

test('hidden on a post that never changed says nothing', () => {
  const html = renderToStaticMarkup(
    <RecordPanel post={post} history={history.slice(-1)} path="/posts/a" earlierVersionsShown={false} />,
  )
  expect(html).not.toContain('not shown on this site')
})

// 0277, 0278: a portfolio's rows are its Publishes; a hidden history keeps one row and the count.
const SECTION = '0x' + 'd'.repeat(64)
const clips = Array.from({ length: 5 }, (_, i) => '0x' + 'e'.repeat(63) + i)
const portfolioHistory = portfolioPublishesFromChangelogs({
  portfolio: [entry(1791574689, 'sections'), entry(1791579000, 'description'), entry(1791590000, 'dates')].map((e, i) =>
    i === 0 ? { ...e, nextValue: [SECTION] } : e,
  ),
  sections: [{ seedUid: SECTION, name: 'Radio', entries: [{ ...entry(1791574680, 'clips'), nextValue: clips }] }],
})
const portfolio = { seedUid: '0x' + 'f'.repeat(64), data: {}, timeCreated: 1791574689 }

test('portfolio: rows have no version links, and a section lists the clips it added, folded past three', () => {
  const html = renderToStaticMarkup(<PortfolioRecordPanel portfolio={portfolio} history={portfolioHistory} />)
  expect(html).not.toContain('Read this version')
  expect(html).toContain('Changed the dates setting')
  expect(html).toContain('Show all 5 clips')
})

test('portfolio hidden: one row, and the count leaves out the settings change', () => {
  const html = renderToStaticMarkup(
    <PortfolioRecordPanel portfolio={portfolio} history={portfolioHistory} earlierVersionsShown={false} />,
  )
  expect(html).toContain('Changed 1 time since')
  expect(html).not.toContain('Same Version as the row below')
})

test('portfolio: a Publish that changed only a clip lists its attestations under its title (0296)', () => {
  const clip = clips[0]!
  const history = portfolioPublishesFromChangelogs({
    portfolio: [{ ...entry(1791574689, 'sections'), nextValue: [SECTION] }],
    sections: [{ seedUid: SECTION, name: 'Radio', entries: [{ ...entry(1791574680, 'clips'), nextValue: [clip] }] }],
    clips: [{ seedUid: clip, entries: [entry(1791574670, 'title'), entry(1791579000, 'note')] }],
    clipTitles: new Map([[clip, 'Tide tables']]),
  })
  const html = renderToStaticMarkup(<PortfolioRecordPanel portfolio={portfolio} history={history} />)
  expect(html).toContain('Edited “Tide tables”')
  expect(html).toContain('Tide tables <span class="font-normal text-ink-3">clip</span>')
  expect(html).toContain('>note<')
})

// 0317: both panels are titled History and print no seal.
test('both panels are titled History and print no seal', () => {
  for (const html of [
    renderToStaticMarkup(<RecordPanel post={post} history={history} path="/posts/a" />),
    renderToStaticMarkup(<PortfolioRecordPanel portfolio={portfolio} history={portfolioHistory} />),
  ]) {
    expect(html).toMatch(/<h2 id="record-panel-title"[^>]*>History<\/h2>/)
    expect(html).not.toContain('imprint-seal')
  }
})
