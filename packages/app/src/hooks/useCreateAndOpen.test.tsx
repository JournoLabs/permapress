// A create that fails has to say so, and Seed's `createItem` fails by resolving to nothing.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, useLocation } = await import('react-router')
const { useCreateAndOpen } = await import('./useCreateAndOpen')

const FAILED = 'Couldn’t create a post. Try again.'
let create: () => Promise<{ seedLocalId: string } | undefined>
let creates: number
let opened: number
let now: ReturnType<typeof useCreateAndOpen>
let path: string
const Reader = () => {
  path = useLocation().pathname
  now = useCreateAndOpen(
    () => {
      creates++
      return create()
    },
    (id) => `/made/${id}`,
    FAILED,
    () => opened++,
  )
  return null
}
const start = () => act(async () => now.start())

const warn = console.warn
let root: ReturnType<typeof createRoot>
beforeEach(async () => {
  console.warn = () => {}
  creates = 0
  opened = 0
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={['/list']}>
        <Reader />
      </MemoryRouter>,
    ),
  )
})
afterEach(() => {
  act(() => root.unmount())
  console.warn = warn
})

test('a create that works opens the item and tells the caller', async () => {
  create = async () => ({ seedLocalId: 'a' })
  await start()
  expect(path).toBe('/made/a')
  expect(opened).toBe(1)
  expect(now).toMatchObject({ isCreating: false, error: null })
})

test('a create that throws gives the sentence and opens nothing', async () => {
  create = async () => {
    throw new Error('no')
  }
  await start()
  expect(now).toMatchObject({ isCreating: false, error: FAILED })
  expect(path).toBe('/list')
  expect(opened).toBe(0)
})

test('a create that resolves to nothing gives the sentence too, until the next try', async () => {
  create = async () => undefined
  await start()
  expect(now).toMatchObject({ isCreating: false, error: FAILED })
  expect(opened).toBe(0)

  create = async () => ({ seedLocalId: 'b' })
  await start()
  expect(now.error).toBeNull()
  expect(path).toBe('/made/b')
})

test('a second press while one runs creates nothing', async () => {
  let finish = (_: { seedLocalId: string }) => {}
  create = () => new Promise((resolve) => (finish = resolve))
  await start()
  await start()
  expect(now.isCreating).toBe(true)
  await act(async () => finish({ seedLocalId: 'c' }))
  expect(creates).toBe(1)
})
