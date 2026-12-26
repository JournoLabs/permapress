// The authors picker edits the stored ids: an author this device can't identify stays on the post
// until it is removed, and every chip has a name and a remove control.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const ADA = { seedLocalId: 'adaLocal01', seedUid: `0x${'ab'.repeat(32)}`, displayName: 'Ada' }
const BEA = { seedLocalId: 'beaLocal01', seedUid: undefined, displayName: 'Bea' }
const TRASHED = { seedLocalId: 'cyLocal001', seedUid: `0x${'cc'.repeat(32)}`, displayName: 'Cy' }
const NAMELESS = { seedLocalId: 'noName0001', seedUid: undefined, displayName: '' }
const STRANGER = `0x${'ee'.repeat(32)}`
const all = [ADA, BEA, TRASHED, NAMELESS]

let identities: typeof all | undefined
let isLoading = false
let saved: unknown[] = []
let refuse: Error | null = null

mock.module('@seedprotocol/react', () => ({
  useItems: () => ({ items: identities, isLoading }),
  useItemProperty: ({ propertyName, seedLocalId, seedUid }: Record<string, string | undefined>) => {
    const hit = all.find((i) => (seedUid && i.seedUid === seedUid) || (seedLocalId && i.seedLocalId === seedLocalId))
    return { property: hit && propertyName === 'displayName' ? { value: hit.displayName } : undefined }
  },
}))
mock.module('@seedprotocol/sdk', () => ({
  getCorrectId: (id: string) => (id?.startsWith('0x') ? { uid: id } : { localId: id }),
}))
mock.module('~/components/Identity/IdentityAvatar', () => ({ default: () => null }))
mock.module('~/helpers/trash', () => ({
  useTrashItems: () => ({}),
  isInTrash: (_: string, i: { seedLocalId: string }) => i.seedLocalId === TRASHED.seedLocalId,
}))
mock.module('~/contexts/PublishPendingDiffContext', () => ({ usePublishPendingDiffContextOptional: () => null }))
mock.module('~/components/PublishProcess/UnpublishedChangeDot', () => ({ UnpublishedChangeDot: () => null }))
mock.module('~/helpers/easAttestationUrl', () => ({ hasPublishedAnchorForPatch: () => false }))
mock.module('~/hooks/useSavePostProperty', () => ({
  useSavePostProperty: () => ({
    save: async (value: unknown) => {
      if (refuse) throw refuse
      saved.push(value)
    },
  }),
}))
const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>
mock.module('~/components/ui/popover', () => ({ Popover: Pass, PopoverContent: Pass, PopoverTrigger: Pass }))
mock.module('~/components/ui/command', () => ({
  Command: Pass,
  CommandEmpty: () => null,
  CommandGroup: Pass,
  CommandInput: () => null,
  CommandList: Pass,
  CommandItem: ({ children, onSelect, keywords }: { children?: ReactNode; onSelect: () => void; keywords: string[] }) => (
    <div role="option" data-keywords={keywords.join(' ')} onClick={onSelect}>
      {children}
    </div>
  ),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { Form } = await import('react-final-form')
const { default: SelectIdentities } = await import('./SelectIdentities')

let root: ReturnType<typeof createRoot>
let host: HTMLElement
const draw = (authorIdentityIds: string[]) =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <Form initialValues={{ authorIdentityIds }} onSubmit={() => {}}>
          {() => <SelectIdentities postId="post-1" />}
        </Form>
      </MemoryRouter>,
    ),
  )
const click = (el: Element | undefined | null) => {
  if (!el) throw new Error('Nothing to click')
  return act(async () => void el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })))
}
const option = (name: string) => [...host.querySelectorAll('[role=option]')].find((o) => o.textContent === name)
const remove = (name: string) => host.querySelector(`button[aria-label="Remove ${name}"]`)
const UNKNOWN = 'Author not in your identities'

beforeEach(() => {
  identities = all
  isLoading = false
  saved = []
  refuse = null
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

test('adding an author keeps one this device can’t identify', async () => {
  await draw([STRANGER])
  await click(option('Ada'))
  expect(saved).toEqual([[STRANGER, ADA.seedUid]])
})

test('taking an author off keeps one this device can’t identify, by either stored id', async () => {
  await draw([ADA.seedLocalId, STRANGER])
  await click(option('Ada'))
  expect(saved).toEqual([[STRANGER]])
})

test('an unidentified author has a chip, never “Nobody yet”, and can be removed', async () => {
  await draw([STRANGER])
  expect(host.textContent).toContain(UNKNOWN)
  expect(host.textContent).not.toContain('Nobody yet')
  expect(host.textContent).toContain('1 author selected')
  await click(remove(UNKNOWN))
  expect(saved).toEqual([[]])
  expect(host.textContent).toContain('Nobody yet. Publish will ask.')
})

test('a trashed author can be removed', async () => {
  await draw([TRASHED.seedUid!, ADA.seedUid!])
  expect(option('Cy')).toBeUndefined()
  await click(remove('Cy'))
  expect(saved).toEqual([[ADA.seedUid]])
})

test('the chip’s link is named by the author, or by its kind', async () => {
  await draw([ADA.seedUid!, NAMELESS.seedLocalId])
  expect([...host.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Ada', 'Unnamed identity'])
})

test('the menu names an identity with no name by its kind, and search finds it by that', async () => {
  await draw([])
  expect(option(NAMELESS.seedLocalId)).toBeUndefined()
  expect(option('Unnamed identity')?.getAttribute('data-keywords')).toContain('Unnamed identity')
})

test('nothing reads as nobody while identities load', async () => {
  identities = undefined
  isLoading = true
  await draw([])
  expect(host.textContent).not.toContain('Nobody yet')
  await draw([STRANGER])
  expect(host.textContent).not.toContain('Nobody yet')
  expect(host.textContent).not.toContain(UNKNOWN)
})

test('a save Seed refuses over a missing author puts the list back and says what to do', async () => {
  refuse = Object.assign(new Error('raw'), { name: 'OutboxOpFailedError', errorName: 'RelationTargetError' })
  await draw(['goneLocal1'])
  await click(option('Ada'))
  expect(host.querySelector('[role=alert]')?.textContent).toBe(
    'Couldn’t save that: an author on this post isn’t on this device any more. Remove that author first. Nothing was saved.',
  )
  expect(host.textContent).toContain('1 author selected')
})
