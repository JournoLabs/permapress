// G16-05: the list is the identities route's index only, so an identity's own page mounts no list
// (no owned-identities query, no EAS pull). G15-01: an identity row prints no post count.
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
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  ResizeObserver: ResizeObserverStub,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React

type Row = { seedLocalId: string; seedUid?: string; displayName?: string; versionsCount: number; attestationCreatedAt?: number }
let identities: Row[] = []
let published = false
const calls = { useItems: 0, pull: 0 }

mock.module('@seedprotocol/react', () => ({
  useItems: () => {
    calls.useItems += 1
    return { items: identities, isLoading: false, error: null }
  },
  useItem: () => ({ item: undefined, isLoading: true, error: null }),
}))
mock.module('thirdweb/react', () => ({
  useActiveAccount: () => undefined,
  useActiveWalletChain: () => undefined,
}))
mock.module('~/helpers/easSync', () => ({
  useEasPullOnView: () => {
    calls.pull += 1
  },
  useEasSyncInProgress: () => false,
}))
mock.module('~/helpers/trash', () => ({
  useTrashItems: () => ({ posts: [], identities: [], publications: [], portfolios: [] }),
  isInTrash: () => false,
  moveToTrash: async () => true,
}))
mock.module('~/hooks/usePublishPendingDiff', () => ({
  usePublishPendingDiff: () => ({
    pendingValueChangeCount: 0,
    pendingDiffLoading: false,
    isPublishedDisplay: published,
    explorerUid: null,
  }),
}))
mock.module('~/hooks/useRunHold', () => ({ useRunHold: () => null }))
mock.module('~/components/Identity/IdentityAvatar', () => ({
  IdentityAvatar: () => React.createElement('span', { 'data-avatar': '' }),
}))

const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Routes, Route } = await import('react-router')
const { default: IdentitiesPage } = await import('./IdentitiesPage')

let root: ReturnType<typeof createRoot> | null = null
async function renderAt(path: string) {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  // The identities routes as main.tsx declares them.
  const tree = React.createElement(
    MemoryRouter,
    { initialEntries: [path] },
    React.createElement(
      Routes,
      null,
      React.createElement(
        Route,
        { path: 'identities' },
        React.createElement(Route, { index: true, element: React.createElement(IdentitiesPage) }),
        React.createElement(Route, {
          path: ':identityId',
          element: React.createElement('p', null, 'identity page'),
        }),
      ),
    ),
  )
  await act(async () => root!.render(tree))
  return host
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  identities = []
  published = false
  calls.useItems = 0
  calls.pull = 0
})

test('an identity page under the identities route runs no list query and no EAS pull', async () => {
  identities = [{ seedLocalId: 'L1', displayName: 'Ada', versionsCount: 1 }]
  const host = await renderAt('/identities/L1')
  expect(host.textContent).toBe('identity page')
  expect(calls.useItems).toBe(0)
  expect(calls.pull).toBe(0)
})

test('the list lists owned identities with a version row', async () => {
  identities = [
    { seedLocalId: 'L1', displayName: 'Ada', versionsCount: 1 },
    { seedLocalId: 'L2', displayName: 'No version', versionsCount: 0 },
  ]
  const host = await renderAt('/identities')
  expect(calls.useItems).toBeGreaterThan(0)
  expect(host.textContent).toContain('Ada')
  expect(host.textContent).not.toContain('No version')
})

test('a published identity row prints no post count', async () => {
  published = true
  identities = [{ seedLocalId: 'L1', seedUid: '0xU1', displayName: 'Ada', versionsCount: 1, attestationCreatedAt: 1 }]
  const host = await renderAt('/identities')
  expect(host.textContent).toContain('Published')
  expect(host.textContent).not.toMatch(/\bposts?\b/)
})
