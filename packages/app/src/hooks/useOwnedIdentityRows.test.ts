// PP-0159: the author picker offers no identity until Trash has answered, and never a trashed one.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React

type Row = { seedLocalId?: string; seedUid?: string; displayName?: string; name?: string }
type Trash = { identities: Row[] } | undefined
let items: Row[] = []
let trash: Trash
let support: unknown = { active: false }
mock.module('@seedprotocol/react', () => ({ useItems: () => ({ items, isLoading: false, error: null }) }))
mock.module('~/helpers/trash', () => ({
  useTrashItems: () => trash,
  isInTrash: (_model: string, row: Row, t: Trash) =>
    Boolean(t?.identities.some((e) => e.seedLocalId === row.seedLocalId)),
}))
mock.module('~/helpers/easSync', () => ({ useEasPullOnView: () => {}, useEasSyncInProgress: () => false }))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => support }))

const { createRoot } = await import('react-dom/client')
const { useOwnedIdentityRows } = await import('./useOwnedIdentityRows')

let result: ReturnType<typeof useOwnedIdentityRows>
const Harness = () => {
  result = useOwnedIdentityRows()
  return null
}
let root: ReturnType<typeof createRoot> | null = null
async function read() {
  root ??= createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness)))
  return result
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  support = { active: false }
})

const ada = { seedLocalId: 'L1', seedUid: '0xU1', displayName: 'Ada', name: 'ada' }
const trashed = { seedLocalId: 'L2', displayName: 'Old' }

test('no identity is offered until Trash has answered, then only those outside it', async () => {
  items = [ada, trashed]
  trash = undefined
  expect(await read()).toEqual({ rows: [], owned: [] })

  trash = { identities: [{ seedLocalId: 'L2' }] }
  const { rows, owned } = await read()
  expect(rows).toEqual([ada] as never)
  expect(owned).toEqual([
    { ref: '0xU1', name: 'Ada', published: true, seedLocalId: 'L1', seedUid: '0xU1' },
  ])
})

test('an identity named after the first read shows its name', async () => {
  const row: Row = { seedLocalId: 'L3' }
  items = [row]
  trash = { identities: [] }
  expect((await read()).owned[0].name).toBe('Unnamed identity')
  row.name = 'Grace'
  expect((await read()).owned[0].name).toBe('Grace')
})

test("support mode reads the owner's identities, not this browser's", async () => {
  items = [ada]
  trash = undefined
  support = { active: true, records: null }
  expect((await read()).owned).toEqual([])
  support = { active: true, records: { publications: [], identities: [{ seedUid: '0xO1', name: 'Owner' }] } }
  expect((await read()).owned.map((o) => o.name)).toEqual(['Owner'])
})

test('a stand-in says which publication keeps it, by its ref', async () => {
  const row: Row & { keptFor?: unknown } = { seedLocalId: 'L4', displayName: 'Jane' }
  items = [row]
  trash = { identities: [] }
  expect((await read()).owned[0].keptFor).toBeUndefined()
  row.keptFor = '0xpub'
  expect((await read()).owned[0].keptFor).toBe('0xpub')
})
