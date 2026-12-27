// Run test's list in the Publish step: each tested item, what would happen to it and what to do.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedTest, FeedTestAnswer, FeedTestRow } from '~/helpers/feedTest'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  NodeFilter: dom.window.NodeFilter,
  DOMParser: dom.window.DOMParser,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { appChainProfile } = await import('~/helpers/chain')
const { default: TestResults } = await import('./TestResults')
type Props = React.ComponentProps<typeof TestResults>

const answer = (over: Partial<FeedTestAnswer> = {}): FeedTestAnswer => ({
  outcome: 'publish', reason: null, field: null, unmet: null, heldAuthor: null, missing: [], skipReason: null,
  bag: { html: '<p>Hello</p>', featureImage: 'https://example.com/a/river.jpg' },
  ...over,
})
const held = answer({ outcome: 'hold', reason: '“Sam Okafor” isn’t on the authors list.', field: 'authors', heldAuthor: 'Sam Okafor', bag: null })
const failed = answer({ outcome: 'fail', reason: 'Could not extract this URL.', bag: null })
const row = (key: string, a: FeedTestAnswer | null, state: FeedTestRow['state'] = a ? 'done' : 'waiting'): FeedTestRow => ({
  item: { key, index: 0, title: `Title ${key}`, ref: { guid: key }, sources: [] },
  state,
  answer: a,
})
const aTest = (rows: FeedTestRow[], over: Partial<FeedTest> = {}): FeedTest => ({
  settings: {} as FeedTest['settings'],
  running: false,
  rows,
  total: rows.length,
  problem: null,
  ...over,
})

let root: ReturnType<typeof createRoot>
let calls: unknown[][]
const $ = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
const text = () => document.body.textContent ?? ''
const button = (name: string) => $('button').find((b) => b.textContent === name) as HTMLButtonElement | undefined
const rowButton = (key: string) => $('button[aria-expanded]').find((b) => b.textContent!.includes(`Title ${key}`)) as HTMLButtonElement
const draw = (over: Partial<Props>) =>
  act(async () =>
    root.render(
      <TestResults
        test={null}
        stale={false}
        saved
        openKey={null}
        loadedKeys={new Set(['a', 'b', 'c'])}
        selectDisabled={false}
        canRun
        onSelect={(...args) => calls.push(['select', ...args])}
        onFix={(...args) => calls.push(['fix', ...args])}
        onTestAgain={(...args) => calls.push(['again', ...args])}
        onRun={() => calls.push(['run'])}
        onStop={() => calls.push(['stop'])}
        {...over}
      />,
    ),
  )
beforeEach(() => {
  calls = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('before a test it says what Run test does', async () => {
  await draw({})
  expect(text()).toContain('Not tested yet')
  expect(text()).toContain(
    'Run test shows what PermaPress would do with the item in the preview and the newest others, up to five. It publishes nothing.',
  )
})

test('while running it counts, offers Stop and says where each item is', async () => {
  await draw({ test: aTest([row('a', answer()), row('b', null, 'testing'), row('c', null)], { running: true }), openKey: 'a' })
  expect($('[aria-live="polite"]')[0]!.textContent).toBe('Tested 1 of 3')
  expect(rowButton('a').textContent).toContain('Would publish')
  expect(rowButton('b').textContent).toContain('Testing…')
  expect(rowButton('c').textContent).toContain('Waiting')
  expect(text()).not.toContain('Nothing was published')
  button('Stop')!.click()
  expect(calls).toEqual([['stop']])
})

test('a held author names the reason and opens Authors on that name', async () => {
  const theRow = row('a', held)
  await draw({ test: aTest([theRow]), openKey: 'a' })
  expect(rowButton('a').textContent).toContain('Would hold')
  expect(rowButton('a').textContent).toContain(held.reason!)
  expect(text()).not.toContain('Would publish')
  button('Decide who this is')!.click()
  expect(calls).toEqual([['fix', theRow, expect.objectContaining({ step: 'authors', author: 'Sam Okafor' })]])
})

test('an open publishing row lists what it would store and record, and counts no records', async () => {
  await draw({ test: aTest([row('a', answer())]), openKey: 'a' })
  expect(rowButton('a').getAttribute('aria-expanded')).toBe('true')
  expect(text()).toContain('Would store on Arweave')
  expect(text()).toContain('The post’s text12 B')
  expect(text()).toContain('Feature imageriver.jpg')
  const record = text().split(`Would record on ${appChainProfile.name}`)[1]!.split('Nothing was published')[0]!
  expect(record).toBe('The post and its first version')
})

test('a closed row shows neither writes nor a fix', async () => {
  await draw({ test: aTest([row('a', answer()), row('b', held)]), openKey: null })
  expect(rowButton('a').getAttribute('aria-expanded')).toBe('false')
  expect(text()).not.toContain('Would store')
  expect(button('Decide who this is')).toBeUndefined()
  rowButton('b').click()
  expect(calls).toEqual([['select', 'b']])
})

test('a failed row can be tested again; only its icon has a colour, and it is --fail', async () => {
  await draw({ test: aTest([row('a', answer()), row('b', held), row('c', failed)]), openKey: 'c' })
  button('Test again')!.click()
  expect(calls).toEqual([['again', 'c']])
  const icons = $('svg').map((svg) => svg.getAttribute('class') ?? '')
  expect(icons).toHaveLength(3)
  expect(icons.filter((c) => c.includes('text-fail'))).toHaveLength(1)
  expect(document.body.innerHTML).not.toMatch(/seal|press(?!e)|green|#[0-9a-f]{6}/)
})

test('a finished test says nothing was published', async () => {
  await draw({ test: aTest([row('a', answer()), row('b', held)]) })
  expect($('[aria-live="polite"]')[0]!.textContent).toBe('1 would publish · 1 would hold')
  expect(text()).toContain(
    'Nothing was published. These items are already in the feed, so turning on won’t publish them. New items will follow the same settings.',
  )
})

test('an out-of-date test says so and keeps its fixes, but not Test again', async () => {
  const stale = { test: aTest([row('a', held), row('b', failed)]), stale: true }
  await draw({ ...stale, saved: false, openKey: 'a' })
  expect(text()).toContain('Settings changed since this test')
  expect(text()).toContain('Save, then run the test again.')
  expect(text()).not.toContain('Nothing was published')
  expect($('ul')[0]!.className).toContain('opacity')
  expect(button('Decide who this is')).toBeDefined()
  await draw({ ...stale, openKey: 'b' })
  expect(text()).toContain('Run the test again to check them.')
  expect(button('Test again')).toBeUndefined()
})

test('a test that never ran says why and offers another', async () => {
  const test = aTest([], { total: 3, problem: { ran: false, reason: 'The feed answered 503' } })
  await draw({ test })
  expect($('[aria-live="polite"]')[0]!.textContent).toBe('The test didn’t run.')
  expect(text()).toContain('The feed answered 503')
  expect($('li')).toHaveLength(0)
  button('Run test again')!.click()
  expect(calls).toEqual([['run']])
  await draw({ test, canRun: false })
  expect(button('Run test again')!.disabled).toBe(true)
})

test('a test that stopped says why above the answers it has', async () => {
  await draw({ test: aTest([row('a', answer())], { total: 3, problem: { ran: true, reason: 'The feed answered 503' } }) })
  expect($('[aria-live="polite"]')[0]!.textContent).toBe('Tested 1 of 3')
  expect(text().indexOf('The test stopped. The feed answered 503')).toBeGreaterThan(-1)
  expect(text().indexOf('The feed answered 503')).toBeLessThan(text().indexOf('Title a'))
})

test('an item no longer in the loaded feed keeps its answer and can’t be opened', async () => {
  await draw({ test: aTest([row('z', answer())]) })
  expect(rowButton('z').disabled).toBe(true)
  expect(rowButton('z').textContent).toContain('Would publish')
  expect(rowButton('z').textContent).toContain('Not in the loaded feed.')
})

test('rows wait while a sample loads', async () => {
  await draw({ test: aTest([row('a', answer())]), selectDisabled: true })
  // Not `disabled`: the row just picked has the focus and keeps it.
  expect(rowButton('a').disabled).toBe(false)
  expect(rowButton('a').getAttribute('aria-disabled')).toBe('true')
  await act(async () => rowButton('a').click())
  expect(calls).toEqual([])
})
