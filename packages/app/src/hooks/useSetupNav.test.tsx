// Setup's tab and the address: `?tab=republish` opens the Re-publish tab, and a tab chosen on the
// page says so in the address, for a reload.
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
const { useSetupNav } = await import('./useSetupNav')

let nav: ReturnType<typeof useSetupNav>
let search: string
const Reader = ({ republishOn }: { republishOn: boolean }) => {
  search = useLocation().search
  nav = useSetupNav({ republishOn })
  return null
}

let root: ReturnType<typeof createRoot>
const open = (at: string, republishOn = true) =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={[at]}>
        <Reader republishOn={republishOn} />
      </MemoryRouter>,
    ),
  )
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => act(() => root.unmount()))

test('opens on Setup with no step chosen', async () => {
  await open('/auto-publish/7')
  expect(nav).toMatchObject({ tab: 'setup', chosenStep: null })
})

test('?tab=republish opens the tab once the flags settle', async () => {
  await open('/auto-publish/7?tab=republish', false)
  expect(nav.tab).toBe('setup')
  await open('/auto-publish/7?tab=republish', true)
  expect(nav.tab).toBe('republish')
})

test('choosing a tab keeps the address in step, and the rest of it', async () => {
  await open('/auto-publish/7?from=list')
  await act(async () => nav.setTab('republish'))
  expect(nav.tab).toBe('republish')
  expect(search).toBe('?from=list&tab=republish')
  await act(async () => nav.setTab('items'))
  expect(nav.tab).toBe('items')
  expect(search).toBe('?from=list')
})

test('a chosen step stays through a change of tab', async () => {
  await open('/auto-publish/7')
  await act(async () => nav.setChosenStep('shape'))
  await act(async () => nav.setTab('items'))
  await act(async () => nav.setTab('setup'))
  expect(nav.chosenStep).toBe('shape')
})
