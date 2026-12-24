// The list row's Delete while a Re-publish uses the Auto-publish (0341).
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import type { MigrationStatus } from '~/helpers/republishApi'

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

// The menu drawn open: what it holds is what's tested, not Radix.
const Through = ({ children }: { children?: ReactNode }) => <>{children}</>
mock.module('~/components/ui/dropdown-menu', () => ({
  DropdownMenu: Through,
  DropdownMenuTrigger: Through,
  DropdownMenuContent: Through,
  DropdownMenuSeparator: () => null,
  DropdownMenuItem: ({ children, disabled }: { children?: ReactNode; disabled?: boolean }) => (
    <div role="menuitem" aria-disabled={disabled ? 'true' : undefined}>
      {children}
    </div>
  ),
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: FeedPipelineListItem } = await import('./FeedPipelineListItem')

let root: ReturnType<typeof createRoot>
let host: HTMLElement
async function draw(status: MigrationStatus | null) {
  const pipeline = {
    id: 9,
    publicationSeedUid: `0x${'ab'.repeat(32)}`,
    feedUrl: 'https://ghost.test/rss/',
    enabled: false,
    lastError: null,
    republish: status ? { id: 3, status, pausedReason: null } : null,
  } as unknown as FeedPipelineResponse
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <FeedPipelineListItem pipeline={pipeline} publicationName="Field Notes" onDelete={() => undefined} />
      </MemoryRouter>,
    ),
  )
}
const deleteItem = () => [...host.querySelectorAll('[role=menuitem]')].find((i) => i.textContent!.startsWith('Delete'))!
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const FACT = 'A Re-publish is using this Auto-publish. Cancel it on the Re-publish tab first.'

for (const status of ['verifying', 'discovering', 'inspecting', 'ready', 'running', 'paused'] as const) {
  test(`Delete is off and says why while a Re-publish is ${status}`, async () => {
    await draw(status)
    expect(deleteItem().getAttribute('aria-disabled')).toBe('true')
    expect(deleteItem().textContent).toBe(`Delete${FACT}`)
    // The row names a Re-publish only while it publishes or is paused.
    expect(host.textContent!.includes('Re-publish · ')).toBe(status === 'running' || status === 'paused')
  })
}

test('Delete is on without a Re-publish', async () => {
  await draw(null)
  expect(deleteItem().getAttribute('aria-disabled')).toBeNull()
  expect(deleteItem().textContent).toBe('Delete')
})
