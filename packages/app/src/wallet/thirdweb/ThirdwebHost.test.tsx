// The host on thirdweb's own provider and button: what the pages are told while it looks for an
// earlier session. A page told `signed-out` first opens Start over a returning author.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  sessionStorage: dom.window.sessionStorage,
  HTMLElement: dom.window.HTMLElement,
  HTMLIFrameElement: dom.window.HTMLIFrameElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ resumeSessionOnConnect: () => {} }),
}))
mock.module('~/hooks/useRunHold', () => ({ useSignOutHold: () => null }))

const { initPublish } = await import('@seedprotocol/publish')
const { getPublishChainConfig } = await import('~/helpers/chain')
initPublish({
  ...getPublishChainConfig(),
  uploadApiBaseUrl: 'http://localhost/upload',
  thirdwebClientId: 'test-client',
  useModularExecutor: true,
})

/** The app's `PublishProvider` gives this; it also starts the Seed client, which this doesn't need. */
const seed = await import('@seedprotocol/publish/thirdweb')
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...seed,
  usePublishConfig: () => ({ useModularExecutor: true }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useWalletStatus } = await import('~/wallet')
const { resetWalletState } = await import('~/wallet/store')
const { USER_DISCONNECTED_SESSION_KEY } = await import('~/helpers/syncInAppWalletAuthToken')
const { default: ThirdwebHost } = await import('./ThirdwebHost')

/** What each effect after a paint saw. */
let seen: string[] = []
const Reader = () => {
  const status = useWalletStatus()
  React.useEffect(() => void seen.push(status), [status])
  return null
}
let root: ReturnType<typeof createRoot>
let mark: HTMLElement
const draw = (tree: React.ReactNode) =>
  act(async () => {
    root.render(
      <>
        <Reader />
        {tree}
      </>,
    )
  })
const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 50)))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  resetWalletState()
  seen = []
  document.body.innerHTML = ''
  mark = document.body.appendChild(document.createElement('span'))
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
})

test('the host arriving goes from restoring to its answer, with no signed-out between', async () => {
  await draw(null)
  await draw(<ThirdwebHost mark={mark} />)
  await settle()
  expect(seen).toEqual(['restoring', 'signed-out'])
  expect(mark.textContent).toContain('Sign in with Seed')
})

test('on a page with no button nothing is restored, so it says signed-out', async () => {
  await draw(null)
  await draw(<ThirdwebHost mark={null} />)
  await settle()
  expect(seen).toEqual(['restoring', 'signed-out'])
})

test('after a sign-out in this tab it says signed-out throughout', async () => {
  sessionStorage.setItem(USER_DISCONNECTED_SESSION_KEY, '1')
  resetWalletState()
  await draw(null)
  await draw(<ThirdwebHost mark={mark} />)
  await settle()
  expect(seen).toEqual(['signed-out'])
})
