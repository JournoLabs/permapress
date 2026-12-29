import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  sessionStorage: dom.window.sessionStorage,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

type FakeAccount = { address: string; signMessage(input: { message: string }): Promise<string> }
const account = (address: string): FakeAccount => ({
  address,
  signMessage: async ({ message }) => `${address} signed ${message}`,
})
const thirdweb = {
  account: undefined as FakeAccount | undefined,
  admin: undefined as FakeAccount | undefined,
  chain: undefined as { id: number; name?: string } | undefined,
  connection: 'unknown' as 'unknown' | 'connecting' | 'connected' | 'disconnected',
  autoConnecting: false,
}
const wallet = { getAccount: () => thirdweb.account, getAdminAccount: () => thirdweb.admin }
const thirdwebReact = await import('thirdweb/react')
mock.module('thirdweb/react', () => ({
  ...thirdwebReact,
  useActiveAccount: () => thirdweb.account,
  useActiveWallet: () => (thirdweb.account ? wallet : undefined),
  useActiveWalletChain: () => thirdweb.chain,
  useActiveWalletConnectionStatus: () => thirdweb.connection,
  useIsAutoConnecting: () => thirdweb.autoConnecting,
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useWalletSession, useWalletStatus } = await import('~/wallet')
const { getWalletState, resetWalletState } = await import('~/wallet/store')
const { SessionBridge, walletStatusFrom } = await import('./SessionBridge')

/** What each effect after a paint saw. */
let seen: string[] = []
const Reader = () => {
  const status = useWalletStatus()
  const address = useWalletSession()?.address
  React.useEffect(() => {
    seen.push(address ? `${status} ${address}` : status)
  }, [status, address])
  return null
}
let root: ReturnType<typeof createRoot>
const draw = (next: Partial<typeof thirdweb> = {}) => {
  Object.assign(thirdweb, next)
  return act(async () =>
    root.render(
      <>
        <SessionBridge />
        <Reader />
      </>,
    ),
  )
}

beforeEach(() => {
  Object.assign(thirdweb, {
    account: undefined,
    admin: undefined,
    chain: undefined,
    connection: 'unknown',
    autoConnecting: false,
  })
  resetWalletState()
  seen = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => act(() => root.unmount()))

test('the status says what Thirdweb’s three answers said together', () => {
  const from = (connection: typeof thirdweb.connection, autoConnecting: boolean, hasAccount: boolean) =>
    walletStatusFrom({ connection, autoConnecting, hasAccount })
  expect(from('connected', false, true)).toBe('signed-in')
  // The account arrives before auto-connect ends.
  expect(from('connected', true, true)).toBe('signed-in')
  expect(from('unknown', true, false)).toBe('restoring')
  expect(from('connecting', true, false)).toBe('restoring')
  expect(from('connecting', false, false)).toBe('connecting')
  expect(from('disconnected', false, false)).toBe('signed-out')
  // No connect button on the page, so nothing tries to restore a session.
  expect(from('unknown', false, false)).toBe('signed-out')
})

test('a reload while signed in goes from restoring to signed in', async () => {
  await draw({ autoConnecting: true })
  await draw({ connection: 'connecting' })
  await draw({ connection: 'connected', account: account('0xada') })
  await draw({ autoConnecting: false })
  expect(seen).toEqual(['restoring', 'signed-in 0xada'])
})

test('the session signs with the account and names its admin and chain', async () => {
  await draw({
    connection: 'connected',
    account: account('0xada'),
    admin: account('0xad314'),
    chain: { id: 11155420, name: 'OP Sepolia' },
  })
  const { session } = getWalletState()
  expect(session).toMatchObject({
    kind: 'seed-account',
    address: '0xada',
    adminAddress: '0xad314',
    chain: { id: 11155420, name: 'OP Sepolia' },
  })
  expect(await session!.signMessage('hello')).toBe('0xada signed hello')
})

test('the session is the same object until the account or chain changes', async () => {
  const ada = account('0xada')
  await draw({ connection: 'connected', account: ada, chain: { id: 1 } })
  const first = getWalletState().session
  await draw()
  expect(getWalletState().session).toBe(first)
  await draw({ account: account('0xbea') })
  expect(getWalletState().session?.address).toBe('0xbea')
})

test('signing out and unmounting both drop the session', async () => {
  await draw({ connection: 'connected', account: account('0xada') })
  await draw({ connection: 'disconnected', account: undefined })
  expect(getWalletState()).toEqual({ status: 'signed-out', session: null })
  await draw({ connection: 'connected', account: account('0xada') })
  await act(async () => root.render(null))
  expect(getWalletState().session).toBeNull()
})
