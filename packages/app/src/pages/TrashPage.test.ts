// G16-10: Trash says nothing is there only once it knows, a row still loading is not "no longer
// available", and a failed delete keeps the entry and says so. G16-08: a draft is deleted only after
// a confirm, and a published item is removed from this device behind an Undo window, with no red
// (0033, 0234). A published item with unpublished changes asks first, naming them, and needs no red
// (0237).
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
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  // The Delete draft confirm is a Radix dialog.
  MutationObserver: dom.window.MutationObserver,
  CustomEvent: dom.window.CustomEvent,
  Event: dom.window.Event,
  NodeFilter: dom.window.NodeFilter,
  requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
  cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React

type Entry = { seedLocalId: string; seedUid?: string }
const empty = () => ({ posts: [] as Entry[], identities: [] as Entry[], publications: [] as Entry[], portfolios: [] as Entry[] })
let trash: ReturnType<typeof empty> | undefined
let found: { item: unknown; isLoading: boolean } = { item: undefined, isLoading: true }
let deleteError: Error | null = null
let deleteCalls = 0
let publishState = { isPublishedDisplay: false, pendingDiffLoading: false, pendingValueChangeCount: 0 }
const removed: Entry[] = []
const toasts: string[] = []
let delayed: { text: string; commit: () => Promise<void>; undone: () => void } | null = null

mock.module('@seedprotocol/react', () => ({
  useItem: () => ({ ...found, error: null }),
  useDeleteItem: () => ({
    deleteItem: async () => {
      deleteCalls += 1
      if (deleteError) throw deleteError
    },
    isLoading: false,
    error: null,
    resetError: () => {},
  }),
}))
mock.module('~/helpers/trash', () => ({
  useTrashItems: () => trash,
  removeFromTrash: async (_model: string, entry: Entry) => {
    removed.push(entry)
  },
  TRASH_KEYS: { Post: 'posts', Identity: 'identities', Publication: 'publications', Portfolio: 'portfolios' },
}))
mock.module('~/helpers/toast', () => ({
  failureToast: (t: string) => toasts.push(t),
  outcomeToast: (t: string) => toasts.push(t),
  delayedCommitToast: (options: NonNullable<typeof delayed>) => {
    delayed = options
  },
}))
mock.module('~/hooks/usePublishPendingDiff', () => ({
  usePublishPendingDiff: () => publishState,
}))
mock.module('~/components/Page/SeedListRow', () => ({
  RowDate: ({ time }: { time: number }) => React.createElement('time', null, String(time)),
  seedRowTime: (item: { attestationCreatedAt?: number }) => item.attestationCreatedAt ?? null,
}))

const { createRoot } = await import('react-dom/client')
const { default: TrashPage } = await import('./TrashPage')

let root: ReturnType<typeof createRoot> | null = null
async function render() {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(React.createElement(TrashPage)))
  return host
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  trash = undefined
  found = { item: undefined, isLoading: true }
  deleteError = null
  deleteCalls = 0
  publishState = { isPublishedDisplay: false, pendingDiffLoading: false, pendingValueChangeCount: 0 }
  removed.length = 0
  toasts.length = 0
  delayed = null
})

const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)

test('Trash is not called empty before it has been read', async () => {
  const host = await render()
  expect(host.textContent).not.toContain('Trash is empty')
  expect(host.textContent).toContain('Loading trash…')
})

test('an entry whose item is still loading offers no Remove from trash', async () => {
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  const host = await render()
  expect(host.textContent).not.toContain('no longer available')
  expect(button('Remove from trash')).toBeUndefined()
})

test('an entry whose item is gone offers Remove from trash', async () => {
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: undefined, isLoading: false }
  const host = await render()
  expect(host.textContent).toContain('Post no longer available')
  expect(button('Remove from trash')).toBeDefined()
})

const dialogButton = (label: string) =>
  [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent?.trim() === label) as
    | HTMLButtonElement
    | undefined
const rowButton = (label: string) =>
  [...document.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === label && !b.closest('[role="dialog"]'),
  ) as HTMLButtonElement | undefined

test('a draft is deleted only after its confirm, and a failed delete keeps the entry and says so', async () => {
  trash = { ...empty(), publications: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', name: 'The Ledger' }, isLoading: false }
  deleteError = new Error('OPFS handle revoked')
  const host = await render()
  expect(host.textContent).toContain('The Ledger')
  expect(host.textContent).toContain('Publication · Draft')
  expect(rowButton('Remove from this device')).toBeUndefined()
  await act(async () => rowButton('Delete draft')!.click())
  expect(deleteCalls).toBe(0)
  expect(document.body.textContent).toContain('Delete this draft?')
  await act(async () => dialogButton('Delete draft')!.click())
  expect(deleteCalls).toBe(1)
  expect(toasts).toEqual(['Couldn’t delete it. It is still in Trash.'])
  expect(removed).toEqual([])
})

test('a confirmed Delete draft takes the entry out of Trash', async () => {
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes' }, isLoading: false }
  await render()
  await act(async () => rowButton('Delete draft')!.click())
  await act(async () => dialogButton('Delete draft')!.click())
  expect(removed).toEqual([{ seedLocalId: 'L1' }])
  expect(toasts).toEqual(['Draft deleted.'])
})

test('a published item is removed from this device behind Undo, with no confirm and no red', async () => {
  publishState = { isPublishedDisplay: true, pendingDiffLoading: false, pendingValueChangeCount: 0 }
  trash = { ...empty(), identities: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', displayName: 'Ada', attestationCreatedAt: 5 }, isLoading: false }
  const host = await render()
  expect(rowButton('Delete draft')).toBeUndefined()
  const remove = rowButton('Remove from this device')!
  expect(remove.className).not.toContain('danger')
  await act(async () => remove.click())
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(delayed?.text).toBe('Removing Ada from this device…')
  expect(host.textContent).toContain('Identity · Removing…')
  expect(deleteCalls).toBe(0)
  await act(async () => delayed!.commit())
  expect(deleteCalls).toBe(1)
  expect(removed).toEqual([{ seedLocalId: 'L1' }])
  expect(toasts).toEqual(['Removed from this device. The published record stands.'])
})

test('Undo puts a published row back and deletes nothing', async () => {
  publishState = { isPublishedDisplay: true, pendingDiffLoading: false, pendingValueChangeCount: 0 }
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes', attestationCreatedAt: 5 }, isLoading: false }
  const host = await render()
  await act(async () => rowButton('Remove from this device')!.click())
  await act(async () => delayed!.undone())
  expect(host.textContent).not.toContain('Removing…')
  expect(deleteCalls).toBe(0)
  expect(removed).toEqual([])
})

test('no delete verb is offered until the publish state has been read', async () => {
  publishState = { isPublishedDisplay: false, pendingDiffLoading: true, pendingValueChangeCount: 0 }
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes' }, isLoading: false }
  await render()
  expect(rowButton('Restore')).toBeDefined()
  expect(rowButton('Delete draft')).toBeUndefined()
  expect(rowButton('Remove from this device')).toBeUndefined()
})

test('a published item with unpublished changes asks first, names them, and has no red', async () => {
  publishState = { isPublishedDisplay: true, pendingDiffLoading: false, pendingValueChangeCount: 2 }
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes', attestationCreatedAt: 5 }, isLoading: false }
  await render()
  await act(async () => rowButton('Remove from this device')!.click())
  expect(delayed).toBeNull()
  expect(deleteCalls).toBe(0)
  const dialog = document.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain('Remove Notes from this device?')
  expect(dialog.textContent).toContain('Notes has 2 changes that were never published.')
  const confirm = dialogButton('Remove from this device')!
  expect(confirm.className).not.toContain('danger')
  await act(async () => dialogButton('Cancel')!.click())
  expect(deleteCalls).toBe(0)
  await act(async () => rowButton('Remove from this device')!.click())
  await act(async () => dialogButton('Remove from this device')!.click())
  // The confirm was the guard: no Undo window on top of it.
  expect(delayed).toBeNull()
  expect(deleteCalls).toBe(1)
  expect(removed).toEqual([{ seedLocalId: 'L1' }])
  expect(toasts).toEqual(['Removed from this device. The published record stands.'])
})

test('a published item with no unpublished changes is removed behind Undo, with no confirm', async () => {
  publishState = { isPublishedDisplay: true, pendingDiffLoading: false, pendingValueChangeCount: 0 }
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes', attestationCreatedAt: 5 }, isLoading: false }
  await render()
  await act(async () => rowButton('Remove from this device')!.click())
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(delayed?.text).toBe('Removing Notes from this device…')
})

test('a draft keeps its own confirm whatever its change count', async () => {
  publishState = { isPublishedDisplay: false, pendingDiffLoading: false, pendingValueChangeCount: 3 }
  trash = { ...empty(), posts: [{ seedLocalId: 'L1' }] }
  found = { item: { seedLocalId: 'L1', title: 'Notes' }, isLoading: false }
  await render()
  expect(rowButton('Remove from this device')).toBeUndefined()
  await act(async () => rowButton('Delete draft')!.click())
  const dialog = document.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain('Delete this draft?')
  expect(dialog.textContent).not.toContain('never published. This device')
  expect(dialogButton('Delete draft')!.className).toContain('bg-danger')
})
