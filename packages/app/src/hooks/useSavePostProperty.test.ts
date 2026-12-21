// useSavePostProperty: a save creates the property row when the post has none, asks the pending
// diff to refresh, and rejects to its caller when the save is refused (0159).
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  CustomEvent: dom.window.CustomEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React

type Savable = { value: unknown; setValue?: (v: unknown) => void; save: () => Promise<void> }
let stored: Savable | null = null
let createItemProperty: (args: unknown) => unknown = () => null

mock.module('@seedprotocol/react', () => ({
  useItemProperty: () => ({ property: stored }),
  useCreateItemProperty: () => ({ create: (args: unknown) => createItemProperty(args) }),
  useItem: () => ({ item: { seedLocalId: 'post-1', properties: [] } }),
}))
mock.module('@seedprotocol/sdk', () => ({
  getPropertySchema: async () => ({ dataType: 'List', ref: 'Identity' }),
  ItemProperty: { retain: () => false },
}))

const { createRoot } = await import('react-dom/client')
const { PUBLISH_PENDING_DIFF_REFRESH_EVENT } = await import('~/helpers/requestPublishPendingDiffRefresh')
const { useSavePostProperty } = await import('./useSavePostProperty')

const refreshes: unknown[] = []
window.addEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, (e) => refreshes.push((e as CustomEvent).detail))

let latest: ReturnType<typeof useSavePostProperty> | null = null
let root: ReturnType<typeof createRoot> | null = null
async function render() {
  const Harness = () => {
    latest = useSavePostProperty({ propertyName: 'authors', postId: 'post-1' })
    return null
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness)))
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  latest = null
  stored = null
  createItemProperty = () => null
  refreshes.length = 0
})

test('a stored property is set, saved and asks a refresh', async () => {
  const saved: unknown[] = []
  stored = { value: [], save: async () => void saved.push(stored!.value) }
  await render()
  await act(async () => latest!.save(['id-1']))
  expect(saved).toEqual([['id-1']])
  expect(refreshes).toEqual([{ seedLocalId: 'post-1' }])
})

test('a missing property is created with its record schema, then saved', async () => {
  const calls: unknown[] = []
  const saved: unknown[] = []
  createItemProperty = (args) => {
    calls.push(args)
    const created: Savable = {
      value: (args as { propertyValue: unknown }).propertyValue,
      setValue: (v) => void (created.value = v),
      save: async () => void saved.push(created.value),
    }
    return created
  }
  await render()
  await act(async () => latest!.save(['id-2']))
  expect(calls).toEqual([
    {
      propertyName: 'authors',
      modelName: 'Post',
      seedLocalId: 'post-1',
      seedUid: undefined,
      propertyValue: ['id-2'],
      propertyRecordSchema: { dataType: 'List', ref: 'Identity' },
    },
  ])
  expect(saved).toEqual([['id-2']])
  expect(refreshes).toEqual([{ seedLocalId: 'post-1' }])
})

test('a refused save rejects to the caller and asks no refresh', async () => {
  stored = {
    value: [],
    save: async () => {
      throw Object.assign(new Error('no'), { name: 'OwnershipError' })
    },
  }
  await render()
  let error: unknown = null
  await act(async () => {
    await latest!.save(['id-3']).catch((e) => (error = e))
  })
  expect((error as Error | null)?.name).toBe('OwnershipError')
  expect(refreshes).toEqual([])
})
