// The connect button inside its host: what signing out ends, and what stops it.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import type { ReactNode } from 'react'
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
  NodeFilter: dom.window.NodeFilter,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
})

let did: string[] = []
let hold: string | null = null
let account: { address: string } | undefined
const wallet = { getAccount: () => account, getAdminAccount: () => undefined }
/** What thirdweb's button was last given. */
let given: { autoConnect: boolean; onDisconnect: () => void }

const thirdwebReact = await import('thirdweb/react')
mock.module('thirdweb/react', () => ({
  ...thirdwebReact,
  ThirdwebProvider: ({ children }: { children: ReactNode }) => children,
  ConnectButton: (props: typeof given) => {
    given = props
    return (
      <button type="button" data-test="menu" onClick={() => did.push('menu opened')}>
        {account?.address ?? 'Sign in'}
      </button>
    )
  },
  useActiveAccount: () => account,
  useActiveWallet: () => (account ? wallet : undefined),
  useActiveWalletChain: () => undefined,
  useActiveWalletConnectionStatus: () => (account ? 'connected' : 'disconnected'),
  useIsAutoConnecting: () => false,
  useConnectModal: () => ({
    connect: async ({ title }: { title: string }) => {
      did.push(`modal: ${title}`)
      if (title === 'closed') throw undefined
      return wallet
    },
    isConnecting: false,
  }),
  useDisconnect: () => ({ disconnect: (w: unknown) => did.push(w === wallet ? 'wallet' : 'another wallet') }),
}))
const seed = await import('@seedprotocol/publish/thirdweb')
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...seed,
  getClient: () => ({ clientId: 'test' }),
  getWalletsForConnectButton: () => [],
  usePublishConfig: () => ({ useModularExecutor: true }),
  markPublishWalletConnected: () => did.push('connected'),
  disconnectPublishWallet: async () => {
    did.push('flag')
    await Promise.resolve()
    did.push('seed cleared')
  },
}))
const publish = await import('@seedprotocol/publish')
publish.PublishManager.stopAll = () => void did.push('publishes')
mock.module('~/billing/billingToken', () => ({ clearBillingToken: () => did.push('token') }))
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => ({ resumeSessionOnConnect: () => did.push('billing resumes') }),
}))
mock.module('~/hooks/useRunHold', () => ({ useSignOutHold: () => hold }))
/** The connect effect asks for a sync, which has its own tests. */
mock.module('~/wallet/thirdweb/walletSync', () => ({
  createWalletSync: () => ({ sync: async () => {}, disconnected: () => did.push('sync') }),
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { signIn, signOut } = await import('~/wallet')
const { USER_DISCONNECTED_SESSION_KEY } = await import('~/helpers/syncInAppWalletAuthToken')
const { default: ThirdwebHost } = await import('./ThirdwebHost')

let root: ReturnType<typeof createRoot>
let mark: HTMLElement
const draw = (at: HTMLElement | null = mark) => act(async () => root.render(<ThirdwebHost mark={at} />))
const menu = () => document.querySelector<HTMLButtonElement>('[data-test=menu]')!

beforeEach(() => {
  did = []
  hold = null
  account = { address: '0xada' }
  sessionStorage.clear()
  document.body.innerHTML = ''
  mark = document.body.appendChild(document.createElement('span'))
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
})

test('Sign out in thirdweb’s menu sets the flag, clears the token and stops publishes at once', async () => {
  await draw()
  did = []
  await act(async () => {
    given.onDisconnect()
    expect(did).toEqual(['flag', 'token', 'publishes', 'sync'])
  })
  expect(given.autoConnect).toBe(false)
})

test('signOut disconnects the wallet, then does what the menu does', async () => {
  await draw()
  did = []
  await act(() => signOut())
  expect(did.slice(0, 5)).toEqual(['wallet', 'flag', 'token', 'publishes', 'sync'])
  expect(did).toContain('seed cleared')
  expect(given.autoConnect).toBe(false)
})

test('signOut works on a page with no button', async () => {
  await draw(null)
  expect(menu()).toBeNull()
  await act(() => signOut())
  expect(did).toEqual(['wallet', 'flag', 'token', 'publishes', 'seed cleared'])
})

test('auto-connect is on, and off after a sign-out in this tab', async () => {
  await draw()
  expect(given.autoConnect).toBe(true)
  await draw(null)
  sessionStorage.setItem(USER_DISCONNECTED_SESSION_KEY, '1')
  await draw()
  expect(given.autoConnect).toBe(false)
})

test('a held sign-out says why instead of opening the menu', async () => {
  hold = 'A publish is running.'
  await draw()
  await act(async () => menu().click())
  expect(did).not.toContain('menu opened')
  expect(document.body.textContent).toContain('A publish is running.')
  hold = null
  await draw()
  await act(async () => menu().click())
  expect(did).toContain('menu opened')
})

test('signIn opens the modal, clears the flag and resumes billing, unless it is closed', async () => {
  account = undefined
  await draw()
  did = []
  let answers: boolean[] = []
  await act(async () => {
    answers = [await signIn('Sign in with Seed to publish')]
  })
  expect(did).toEqual(['modal: Sign in with Seed to publish', 'connected', 'billing resumes'])
  did = []
  await act(async () => {
    answers.push(await signIn('closed'))
  })
  expect(did).toEqual(['modal: closed'])
  expect(answers).toEqual([true, false])
})
