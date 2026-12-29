// G15-07: Remove on image fields calls Seed's `clear()` (not `retract`), the field reads empty
// afterwards, and the pending diff is asked to refresh so the publish count picks up the removal.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  CustomEvent: dom.window.CustomEvent,
  KeyboardEvent: dom.window.KeyboardEvent,
  MouseEvent: dom.window.MouseEvent,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  ResizeObserver: ResizeObserverStub,
  IS_REACT_ACT_ENVIRONMENT: true,
})
Object.assign(dom.window, { ResizeObserver: ResizeObserverStub })

type MockProperty = {
  propertyName: string
  seedLocalId: string
  value: unknown
  clear: ReturnType<typeof mock>
}

// One store for every mocked property; a clear empties the value and redraws its readers.
const listeners = new Set<() => void>()
let version = 0
const notify = () => {
  version += 1
  for (const l of listeners) l()
}
const properties = new Map<string, MockProperty>()
function setProperty(propertyName: string, value: unknown): MockProperty {
  const property: MockProperty = {
    propertyName,
    seedLocalId: 'seed-1',
    value,
    clear: mock(async () => {
      property.value = undefined
      notify()
    }),
  }
  properties.set(propertyName, property)
  return property
}

const React = await import('react')
const { act } = React

mock.module('@seedprotocol/react', () => ({
  useItemProperty: ({ propertyName }: { propertyName: string }) => {
    React.useSyncExternalStore(
      (l) => {
        listeners.add(l)
        return () => listeners.delete(l)
      },
      () => version,
    )
    return { property: properties.get(propertyName), isLoading: false }
  },
  SeedImage: () => React.createElement('img', { 'data-seed-image': '' }),
}))
mock.module('@seedprotocol/sdk', () => ({ ItemProperty: class {} }))
mock.module('~/hooks/usePropertyWrite', () => ({
  usePropertyWrite: () => ({ write: async () => {}, saveError: null, property: null }),
}))
const toasts: string[] = []
mock.module('~/helpers/toast', () => ({ failureToast: (t: string) => toasts.push(t) }))

const { createRoot } = await import('react-dom/client')
const { PUBLISH_PENDING_DIFF_REFRESH_EVENT } = await import('~/helpers/requestPublishPendingDiffRefresh')
const { FormFieldImage } = await import('~/components/Form/FormFieldImage')
const { ManageHead } = await import('~/components/Manage/ManageHead')

const refreshes: unknown[] = []
window.addEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, (e) => refreshes.push((e as CustomEvent).detail))

let root: ReturnType<typeof createRoot> | null = null
async function render(element: React.ReactElement) {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(element))
  return host
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  properties.clear()
  refreshes.length = 0
  toasts.length = 0
})

const buttons = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')].filter(
    (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
  )

test('FormFieldImage: Remove clears the property and the field shows empty', async () => {
  const image = setProperty('image', 'blob:http://localhost/old')
  const onRemoved = mock(() => {})
  const Harness = () => {
    const [value, setValue] = React.useState<string>('blob:http://localhost/old')
    const input = { name: 'clip-image', value, onChange: setValue, onBlur: () => {}, onFocus: () => {} }
    return React.createElement(FormFieldImage, {
      itemProperty: image as never,
      input: input as never,
      onFile: () => {},
      onRemoved,
    })
  }
  await render(React.createElement(Harness))
  expect(buttons('Change')).toHaveLength(1)

  const [remove] = buttons('Remove')
  expect(remove).toBeDefined()
  await act(async () => remove.click())

  expect(image.clear).toHaveBeenCalledTimes(1)
  expect(image.clear.mock.calls[0]).toEqual([])
  expect(onRemoved).toHaveBeenCalledTimes(1)
  expect(document.querySelector('img')).toBeNull()
  expect(buttons('Upload a file')).toHaveLength(1)
  expect(buttons('Remove')).toHaveLength(0)
  expect(refreshes).toEqual([{ seedLocalId: 'seed-1' }])
})

test('FormFieldImage: a refused removal puts the image back and says so', async () => {
  const image = setProperty('image', 'blob:http://localhost/old')
  const onRemoved = mock(() => {})
  image.clear = mock(async () => {
    throw Object.assign(new Error('nope'), { name: 'OwnershipError' })
  })
  const Harness = () => {
    const [value, setValue] = React.useState<string>('blob:http://localhost/old')
    const input = { name: 'clip-image', value, onChange: setValue, onBlur: () => {}, onFocus: () => {} }
    return React.createElement(FormFieldImage, {
      itemProperty: image as never,
      input: input as never,
      onFile: () => {},
      onRemoved,
    })
  }
  await render(React.createElement(Harness))
  await act(async () => buttons('Remove')[0].click())

  expect(document.querySelector('img')).not.toBeNull()
  expect(document.querySelector('[role="alert"]')?.textContent).toBe('Couldn’t remove the image. Nothing changed.')
  expect(refreshes).toEqual([])
  expect(onRemoved).not.toHaveBeenCalled()
})

test('ManageHead: Remove on the band clears coverImage and brings back Add photo', async () => {
  const cover = setProperty('coverImage', 'blob:http://localhost/cover')
  setProperty('name', 'The Ledger')
  await render(
    React.createElement(ManageHead, { model: 'Publication', ids: { seedLocalId: 'seed-1' }, sealed: false, actions: null }),
  )
  expect(buttons('Add photo')).toHaveLength(0)
  expect(buttons('Change photo')).toHaveLength(1)

  await act(async () => buttons('Remove')[0].click())

  expect(cover.clear).toHaveBeenCalledTimes(1)
  expect(cover.clear.mock.calls[0]).toEqual([])
  expect(buttons('Add photo')).toHaveLength(1)
  expect(buttons('Change photo')).toHaveLength(0)
  expect(refreshes).toEqual([{ seedLocalId: 'seed-1' }])
  expect(toasts).toEqual([])
})

test('ManageHead: the mark menu removes the portrait', async () => {
  const avatar = setProperty('avatarImage', 'blob:http://localhost/me')
  setProperty('displayName', 'Ada')
  await render(
    React.createElement(ManageHead, { model: 'Identity', ids: { seedLocalId: 'seed-1' }, sealed: false, actions: null }),
  )
  const [trigger] = buttons('Change portrait')
  expect(trigger).toBeDefined()
  await act(async () => {
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  const [remove] = buttons('Remove')
  expect(remove?.getAttribute('role')).toBe('menuitem')
  await act(async () => remove.click())

  expect(avatar.clear).toHaveBeenCalledTimes(1)
  expect(avatar.clear.mock.calls[0]).toEqual([])
  expect(buttons('Add portrait')).toHaveLength(1)
})
