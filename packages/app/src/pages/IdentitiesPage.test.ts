// G16-05: the list is the identities route's index only, so an identity's own page mounts no list
// (no owned-identities query, no EAS pull). G15-01: an identity row prints no post count.
// The three list pages share CreateListPage, so their buttons name what they create alike.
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

type Row = { seedLocalId: string; seedUid?: string; displayName?: string; versionsCount: number; attestationCreatedAt?: number; keptFor?: string }
let identities: Row[] = []
let publications: { seedLocalId: string; seedUid: string; name: string }[] = []
let published = false
let standIns = false
const calls = { useItems: 0, publications: 0, pull: 0 }

const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({
  ...seedReact,
  useItems: ({ modelName }: { modelName: string }) => {
    calls.useItems += 1
    if (modelName === 'Publication') {
      calls.publications += 1
      if (standIns) return { items: publications, isLoading: false, error: null }
    }
    return { items: identities, isLoading: false, error: null }
  },
  useItem: () => ({ item: undefined, isLoading: true, error: null }),
}))
mock.module('~/wallet', () => ({ useWalletSession: () => null }))
mock.module('~/helpers/features', () => ({
  useFeature: (name: string) => standIns && name === 'stand-ins',
  featureOn: () => standIns,
  PERMAPRESS_ENV: 'development',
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
const created = async () => undefined
mock.module('~/helpers/createIdentity', () => ({ createIdentity: created }))
mock.module('~/helpers/createPublication', () => ({ createPublication: created }))
mock.module('~/helpers/createPortfolio', () => ({ createPortfolio: created }))
mock.module('~/components/Page/NamedListItem', () => ({ default: () => null }))
mock.module('~/hooks/useRunHold', () => ({ useRunHold: () => null }))
mock.module('~/components/Identity/IdentityAvatar', () => ({
  IdentityAvatar: () => React.createElement('span', { 'data-avatar': '' }),
}))

let premium = { billingEnabled: false, isPremium: false, loading: false }
mock.module('~/hooks/usePremiumEntitlement', () => ({ usePremiumEntitlement: () => premium }))

const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Routes, Route } = await import('react-router')
const { default: IdentitiesPage } = await import('./IdentitiesPage')
const { default: PublicationsPage } = await import('./PublicationsPage')
const { default: PortfoliosPage } = await import('./PortfoliosPage')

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
      React.createElement(Route, { path: 'publications', element: React.createElement(PublicationsPage) }),
      React.createElement(Route, { path: 'portfolios', element: React.createElement(PortfoliosPage) }),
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
  premium = { billingEnabled: false, isPremium: false, loading: false }
  publications = []
  standIns = false
  calls.useItems = 0
  calls.publications = 0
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

const buttons = (host: HTMLElement) => [...host.querySelectorAll('button')].map((b) => b.textContent)

test('each list page has one button, in the same words with rows and without', async () => {
  for (const [path, action] of [
    ['/identities', 'Create identity'],
    ['/publications', 'Create publication'],
    ['/portfolios', 'Create portfolio'],
  ] as const) {
    identities = [{ seedLocalId: 'L1', displayName: 'Ada', versionsCount: 1 }]
    const listed = await renderAt(path)
    expect(buttons(listed).filter((text) => text?.startsWith('Create'))).toEqual([action])
    act(() => root?.unmount())

    identities = []
    const empty = await renderAt(path)
    expect(buttons(empty)).toEqual([action])
    act(() => root?.unmount())
  }
})

test('the Premium line is on Publications only, and only without Premium', async () => {
  premium = { billingEnabled: true, isPremium: false, loading: false }
  expect((await renderAt('/publications')).textContent).toContain('Upgrade to Premium')
  act(() => root?.unmount())
  expect((await renderAt('/portfolios')).textContent).not.toContain('Upgrade to Premium')
  act(() => root?.unmount())
  premium = { billingEnabled: true, isPremium: true, loading: false }
  expect((await renderAt('/publications')).textContent).not.toContain('Upgrade to Premium')
})

test('stand-ins are listed apart with who keeps each, only while the flag is on (0246)', async () => {
  published = true
  publications = [{ seedLocalId: 'P1', seedUid: '0xPUB', name: 'Saltline Press' }]
  identities = [
    { seedLocalId: 'L1', seedUid: '0xU1', displayName: 'Ada', versionsCount: 1 },
    { seedLocalId: 'L2', seedUid: '0xU2', displayName: 'Jane', versionsCount: 1, keptFor: '0xpub' },
  ]
  const off = await renderAt('/identities')
  expect(off.textContent).toContain('Jane')
  expect(off.textContent).not.toContain('Kept bylines')
  expect(off.textContent).not.toContain('Kept by')
  expect(calls.publications).toBe(0)
  act(() => root?.unmount())

  standIns = true
  const on = await renderAt('/identities')
  expect(on.querySelector('h2')?.textContent).toBe('Kept bylines')
  expect(on.querySelector('section')?.textContent).toContain('Kept by Saltline Press')
  expect(on.querySelector('section')?.textContent).not.toContain('Ada')
})
