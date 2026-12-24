// The Re-publish tab's Cancel, from every unfinished state, and what it shows afterwards (0341).
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'
import type { Migration } from '~/helpers/republishApi'
import type { UseRepublish } from '~/hooks/useRepublish'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

type Toast = { onAutoClose?: () => void; action?: { label: string; onClick: () => void }; duration?: number }
const toasts: { text: string; options: Toast }[] = []
mock.module('sonner', () => ({
  toast: Object.assign((text: string, options: Toast = {}) => toasts.push({ text, options }), { dismiss: () => {} }),
}))
const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({ ...seedReact, useItems: () => ({ items: [] }) }))
mock.module('~/hooks/useOwnedIdentityRows', () => ({ useOwnedIdentityRows: () => ({ rows: [], owned: [] }) }))
mock.module('~/hooks/useRevokedSeeds', () => ({ useRevokedSeeds: () => new Map() }))
mock.module('~/components/Republish/ApproveDialog', () => ({ default: () => null }))
mock.module('~/components/Republish/LinkablePages', () => ({ default: () => null }))
// The menu drawn open: what it holds is what's tested, not Radix.
const Through = ({ children }: { children?: ReactNode }) => <>{children}</>
mock.module('~/components/ui/dropdown-menu', () => ({
  DropdownMenu: Through,
  DropdownMenuTrigger: Through,
  DropdownMenuContent: Through,
  DropdownMenuItem: ({ children, onSelect }: { children?: ReactNode; onSelect?: () => void }) => (
    <button type="button" onClick={onSelect}>
      {children}
    </button>
  ),
}))

const { act, useState } = await import('react')
const { createRoot } = await import('react-dom/client')
const { batch, migration } = await import('~/helpers/republishTestData')
const { default: RepublishTab } = await import('./RepublishTab')

let root: ReturnType<typeof createRoot>
let host: HTMLElement
let cancels = 0

/** The tab over a Re-publish whose cancel answers as the server does. */
function Tab({ from, onStart }: { from: Partial<Migration>; onStart?: (sourceUrl: string) => Promise<unknown> }) {
  const [m, setM] = useState(() => migration(from))
  const [peek] = useState(() => async () => batch({ count: 2 }))
  const r = {
    migration: m,
    candidates: [],
    tests: [],
    loading: false,
    busy: false,
    error: null,
    peekApproval: peek,
    cancel: async () => {
      cancels++
      setM({ ...m, status: 'cancelled', cancelledAt: '2026-12-10T15:44:00' })
    },
  } as unknown as UseRepublish
  return (
    <RepublishTab
      r={r}
      feedSite=""
      onStart={onStart}
      publicationName="Field Notes"
      home="source"
      onHome={() => undefined}
    />
  )
}
async function draw(from: Partial<Migration>, onStart?: (sourceUrl: string) => Promise<unknown>) {
  cancels = 0
  toasts.length = 0
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root.render(<Tab from={from} onStart={onStart} />))
}
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)
const press = (name: string) => act(async () => button(name)!.click())
const CANCEL = 'Cancel the Re-publish'
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const UNFINISHED: Partial<Migration>[] = [
  { status: 'verifying', linkBack: { ...migration().linkBack, state: 'not_checked' } },
  { status: 'discovering' },
  { status: 'inspecting' },
  { status: 'ready' },
  { status: 'running', approvedCount: 5 },
  { status: 'paused', pausedReason: 'author', approvedCount: 5 },
]
for (const from of UNFINISHED) {
  test(`${from.status}: Cancel waits out its Undo window, then is sent once`, async () => {
    await draw(from)
    await press(CANCEL)
    expect(toasts.map((t) => t.text)).toEqual(['Cancelling the Re-publish of ghost.test.'])
    expect(toasts[0]!.options.duration).toBe(4000)
    expect(host.textContent).toContain('Cancelling…')
    expect(cancels).toBe(0)
    await act(async () => toasts[0]!.options.onAutoClose!())
    expect(cancels).toBe(1)
    expect(host.textContent).not.toContain('Cancelling…')
    expect(button(CANCEL)).toBeUndefined()
  })
}

test('Undo before approval sends nothing and puts the steps back', async () => {
  await draw({ status: 'ready' })
  expect(button('Publish 2 posts')!.disabled).toBe(false)
  await press(CANCEL)
  expect(button('Publish 2 posts')!.disabled).toBe(true)
  await act(async () => toasts[0]!.options.action!.onClick())
  expect(cancels).toBe(0)
  expect(host.textContent).not.toContain('Cancelling…')
  expect(button('Publish 2 posts')!.disabled).toBe(false)
})

test('one that ended before approval offers no Cancel', async () => {
  await draw({ status: 'failed', failure: 'No posts.' })
  expect(button(CANCEL)).toBeUndefined()
})

test('cancelled before approval, the tab says so and can start the site again', async () => {
  const started: string[] = []
  await draw({ status: 'cancelled', cancelledAt: '2026-12-10T15:44:00' }, async (url) => started.push(url))
  expect(host.textContent).toContain('Cancelled Dec 10, 3:44 pm. Nothing was published.')
  expect(host.textContent).not.toContain('Which posts')
  await press('Start a Re-publish')
  expect(started).toEqual(['https://ghost.test'])
})

test('cancelled on its own page, before it has an Auto-publish, it says so rather than that it’s gone', async () => {
  await draw({ status: 'cancelled', cancelledAt: '2026-12-10T15:44:00', pipelineId: null })
  expect(host.textContent).toBe('Cancelled Dec 10, 3:44 pm. Nothing was published.')
})
