// useRepublishSelection: one owner for the posts a Re-publish publishes, whichever step changes it.
import { afterEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { Candidate, Migration, SelectionBody } from '~/helpers/republishApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { candidate, migration } = await import('~/helpers/republishTestData')
const { SELECTION_DEBOUNCE_MS, useRepublishSelection } = await import('./useRepublishSelection')

const cutShort = (id: number, over: Partial<Candidate> = {}) =>
  candidate(id, { state: 'excluded', excludedReason: 'access_unknown', access: 'unknown', ...over })

const saves: SelectionBody[] = []
let m: Migration = migration()
let candidates: Candidate[] = []
let fail = false
let hold: Promise<void> | null = null
/** The server: keeps the selection, marks what it selects, and the hook's props follow. */
const save = async (_id: number, body: SelectionBody) => {
  saves.push(body)
  await hold
  if (fail) throw new Error('503')
  m = { ...m, selection: body.mode === 'manual' ? { mode: 'manual' } : body }
  if (body.mode === 'manual') candidates = candidates.map((c) => ({ ...c, selected: body.picked.includes(c.id) }))
  root?.render(React.createElement(Harness))
}

let latest: ReturnType<typeof useRepublishSelection> | null = null
let root: ReturnType<typeof createRoot> | null = null
const Harness = () => {
  latest = useRepublishSelection({ m, candidates, save, unassignedDefault: { mode: 'hold' } })
  return null
}
const settle = () => act(async () => new Promise<void>((r) => setTimeout(r, SELECTION_DEBOUNCE_MS + 30)))
async function render() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness)))
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  saves.length = 0
  fail = false
  hold = null
  m = migration()
  candidates = []
})

test('two ticks inside the wait are one write holding both, and show at once', async () => {
  m = migration({ selection: { mode: 'manual' } })
  candidates = [candidate(1, { selected: true }), cutShort(2), cutShort(3)]
  await render()
  await act(async () => latest!.tick([2], true))
  expect([...latest!.selected]).toEqual([1, 2])
  await act(async () => latest!.tick([3], true))
  expect(latest!.saving).toBe(true)
  await settle()
  expect(saves).toEqual([{ mode: 'manual', picked: [1, 2, 3] }])
  expect([...latest!.selected]).toEqual([1, 2, 3])
  expect(latest!.saving).toBe(false)
})

test('a tick from Posts found is there when Which posts changes the list next', async () => {
  // Every post found, then one that looked cut short, then one unticked in the other step.
  candidates = [candidate(1, { selected: true }), candidate(2, { selected: true }), cutShort(3)]
  await render()
  expect(latest!.mode).toBe('all')
  await act(async () => latest!.tick([3], true))
  expect(latest!.mode).toBe('manual')
  await act(async () => latest!.tick([1], false))
  await settle()
  expect(saves).toEqual([{ mode: 'manual', picked: [2, 3] }])
})

test('leaving with a write pending sends it', async () => {
  candidates = [candidate(1, { selected: true }), candidate(2, { selected: true })]
  await render()
  await act(async () => latest!.tick([2], false))
  expect(saves).toEqual([])
  act(() => root!.unmount())
  root = null
  expect(saves).toEqual([{ mode: 'manual', picked: [1] }])
  await settle()
  expect(saves).toHaveLength(1)
})

test('a change made while a write is on its way is kept and sent after it', async () => {
  m = migration({ selection: { mode: 'manual' } })
  candidates = [candidate(1), candidate(2)]
  await render()
  let release = () => {}
  hold = new Promise((r) => (release = r))
  await act(async () => latest!.tick([1], true))
  await settle()
  await act(async () => latest!.tick([2], true))
  await act(async () => release())
  expect([...latest!.selected]).toEqual([1, 2])
  await settle()
  expect(saves.at(-1)).toEqual({ mode: 'manual', picked: [1, 2] })
})

test("a write the server refuses goes back to the server's list", async () => {
  m = migration({ selection: { mode: 'manual' } })
  candidates = [candidate(1, { selected: true }), candidate(2)]
  await render()
  fail = true
  await act(async () => latest!.tick([2], true))
  await settle()
  expect([...latest!.selected]).toEqual([1])
  expect(latest!.saving).toBe(false)
})

test('a date range ticks the posts in it, and is remembered across the other presets', async () => {
  candidates = [candidate(1, { selected: true }), candidate(2, { selected: true }), candidate(3, { selected: true, datePublished: null })]
  await render()
  await act(async () => latest!.choose('window'))
  expect([latest!.from, latest!.to]).toEqual(['2021-01-01', '2021-01-02'])
  await act(async () => latest!.setRange({ from: '2021-01-02' }))
  expect([...latest!.selected]).toEqual([2])
  await settle()
  await act(async () => latest!.choose('manual'))
  expect([...latest!.selected]).toEqual([])
  await settle()
  await act(async () => latest!.choose('window'))
  await settle()
  expect(saves).toEqual([
    { mode: 'window', from: '2021-01-02', to: '2021-01-02' },
    { mode: 'manual', picked: [] },
    { mode: 'window', from: '2021-01-02', to: '2021-01-02' },
  ])
})

test("the rule for a name goes with the selection once the author sets it, and not before", async () => {
  candidates = [candidate(1, { selected: true })]
  await render()
  expect(latest!.unassigned).toEqual({ mode: 'hold' })
  await act(async () => latest!.setUnassigned({ mode: 'name_only' }))
  expect(latest!.unassigned).toEqual({ mode: 'name_only' })
  await settle()
  expect(saves).toEqual([{ mode: 'all', unassignedAuthor: 'name_only' }])
})
