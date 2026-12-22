// usePropertyWrite: a write asks the pending diff to refresh through the window event, once the
// writes pause, and a property row that can't be created says so (0159) instead of failing silently.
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

type StoredProperty = { value: unknown; propertyRecordSchema: object; save: () => Promise<void> }
let stored: StoredProperty | null = null
let createItemProperty: (args: unknown) => unknown = () => null

mock.module('@seedprotocol/react', () => ({
  useItemProperty: () => ({ property: stored }),
  useCreateItemProperty: () => ({ create: (args: unknown) => createItemProperty(args) }),
  useItem: () => ({ item: { seedLocalId: 'seed-1', properties: [] } }),
}))
mock.module('@seedprotocol/sdk', () => ({
  getPropertySchema: async () => ({ dataType: 'Text' }),
  ItemProperty: { retain: () => false },
}))

const { createRoot } = await import('react-dom/client')
const { PUBLISH_PENDING_DIFF_REFRESH_EVENT } = await import('~/helpers/requestPublishPendingDiffRefresh')
const { usePropertyWrite } = await import('./usePropertyWrite')

const refreshes: unknown[] = []
window.addEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, (e) => refreshes.push((e as CustomEvent).detail))

let latest: ReturnType<typeof usePropertyWrite> | null = null
let root: ReturnType<typeof createRoot> | null = null
async function render() {
  const Harness = () => {
    latest = usePropertyWrite({ modelName: 'Post', propertyName: 'title', seedLocalId: 'seed-1' })
    return null
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness)))
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const warn = console.warn

afterEach(() => {
  act(() => root?.unmount())
  root = null
  latest = null
  stored = null
  createItemProperty = () => null
  refreshes.length = 0
  console.warn = warn
})

test('writes ask the pending diff to refresh once, after they pause', async () => {
  stored = { value: '', propertyRecordSchema: {}, save: async () => {} }
  await render()
  await act(async () => {
    await latest!.write('a')
    await latest!.write('ab')
    await wait(600)
  })
  expect(stored.value).toBe('ab')
  expect(refreshes).toEqual([{ seedLocalId: 'seed-1' }])
  expect(latest!.saveError).toBeNull()
})

test('a property row that cannot be created shows the 0159 sentence and asks no refresh', async () => {
  console.warn = () => {}
  createItemProperty = () => {
    throw Object.assign(new Error('no'), { name: 'OwnershipError' })
  }
  await render()
  await act(async () => {
    await latest!.write('a')
    await wait(600)
  })
  expect(latest!.saveError).toBe(
    'Couldn’t save that: the wallet you’re signed in with doesn’t own this. Nothing was saved.',
  )
  expect(refreshes).toEqual([])
})

test('a created property is saved and asks a refresh', async () => {
  const saved: unknown[] = []
  createItemProperty = () => {
    const created = {
      value: 'a' as unknown,
      setValue(v: unknown) {
        created.value = v
      },
      save: async () => {
        saved.push(created.value)
      },
    }
    return created
  }
  await render()
  await act(async () => {
    await latest!.write('a')
    await wait(600)
  })
  expect(saved).toEqual(['a'])
  expect(refreshes).toEqual([{ seedLocalId: 'seed-1' }])
  expect(latest!.saveError).toBeNull()
})

test('saved() waits for the save to land and answers its refusal', async () => {
  console.warn = () => {}
  let release: () => void = () => {}
  stored = {
    value: '',
    propertyRecordSchema: {},
    save: () =>
      new Promise<void>((_, reject) => {
        release = () => reject(Object.assign(new Error('no'), { name: 'OwnershipError' }))
      }),
  }
  await render()
  let answer: string | null | undefined
  let pending: Promise<string | null> | null = null
  await act(async () => {
    pending = latest!.saved('publication')
    await wait(10)
  })
  pending!.then((a) => (answer = a))
  await wait(10)
  expect(answer).toBeUndefined()
  await act(async () => {
    release()
    await wait(10)
  })
  expect(answer).toBe('Couldn’t save that: the wallet you’re signed in with doesn’t own this. Nothing was saved.')
})

test('saved() answers null once the save lands', async () => {
  stored = { value: '', propertyRecordSchema: {}, save: async () => {} }
  await render()
  let answer: string | null | undefined
  await act(async () => {
    answer = await latest!.saved('source')
  })
  expect(answer).toBeNull()
  expect(stored.value).toBe('source')
})
