// Activity's Stop and Delete follow the inspector's: neither while an attestation attempt is open.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'
import type { PublishProcessRecord } from '@seedprotocol/publish'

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

const did: string[] = []
const seed = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...seed,
  PublishManager: { stopPublish: (id: string) => did.push(`stop ${id}`) },
  deletePublishProcessById: async (id: number) => void did.push(`delete ${id}`),
}))
// The menu drawn open, so its items can be read and pressed.
const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>
mock.module('~/components/ui/dropdown-menu', () => ({
  DropdownMenu: Pass,
  DropdownMenuTrigger: Pass,
  DropdownMenuContent: Pass,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuItem: ({ children, onSelect, disabled, title }: { children: ReactNode; onSelect: () => void; disabled?: boolean; title?: string }) => (
    <button data-item onClick={onSelect} disabled={disabled} title={title}>
      {children}
    </button>
  ),
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: ActivityListItem } = await import('./ActivityListItem')

let root: ReturnType<typeof createRoot>
async function draw(over: Partial<PublishProcessRecord>) {
  const record = {
    id: 7,
    seedLocalId: 'post-1',
    modelName: 'Post',
    status: 'in_progress',
    startedAt: 100,
    persistedSnapshot: '',
    ...over,
  } as PublishProcessRecord
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      <MemoryRouter>
        <ActivityListItem activity={{ type: 'publish', record }} />
      </MemoryRouter>,
    ),
  )
}
const at = (value: string) => ({ persistedSnapshot: JSON.stringify({ value }) })
const item = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[data-item]')].find((b) => b.textContent === label)

beforeEach(() => {
  did.length = 0
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

for (const value of ['reconcilingAttestations', 'checkingGiveUp']) {
  test(`${value}: no Stop, and Delete waits for the check`, async () => {
    await draw(at(value))
    expect(item('Stop')).toBeUndefined()
    expect(item('Delete')!.disabled).toBe(true)
    expect(item('Delete')!.title).toBe('Checking whether the last attestation landed. Delete is back when that finishes.')
  })
}

test('waiting for Retry: no Stop, and Delete says to open the run', async () => {
  await draw(at('attestationFailureRecoverable'))
  expect(item('Stop')).toBeUndefined()
  expect(item('Delete')!.title).toBe('Open the run and Retry or Dismiss it first.')
})

test('a row with no state waits for Retry by its error step', async () => {
  await draw({ errorMessage: 'execution reverted', errorStep: 'creatingAttestations' })
  expect(item('Stop')).toBeUndefined()
  expect(item('Delete')!.disabled).toBe(true)
})

test('an upload can be stopped, and Delete stops it first', async () => {
  await draw(at('uploadingViaBundler'))
  expect(item('Stop')).toBeDefined()
  await act(async () => item('Delete')!.click())
  expect(did).toEqual(['stop post-1', 'delete 7'])
})

test('a finished row has Delete alone', async () => {
  await draw({ status: 'completed', ...at('success') })
  expect(item('Stop')).toBeUndefined()
  await act(async () => item('Delete')!.click())
  expect(did).toEqual(['delete 7'])
})
