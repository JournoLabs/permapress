// The managed account is looked up after a sign-in. That must leave the session's `ensureSession`
// as it was: AutoPublishPage loads its list again for each new one.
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
  localStorage: dom.window.localStorage,
  sessionStorage: dom.window.sessionStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
})
const ADA = '0x00000000000000000000000000000000000000a1'
const MANAGED = '0x000000000000000000000000000000000005eed1'
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const token = `${b64({ alg: 'HS256' })}.${b64({ sub: ADA, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`

let foundManaged: (address: string) => void = () => {}
const reported: unknown[][] = []
mock.module('~/wallet/seedAccount', () => ({
  connectedManagedAddress: () => new Promise<string>((resolve) => (foundManaged = resolve)),
}))
mock.module('~/helpers/toast', () => ({ failureToast: () => {} }))
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BILLING_ENABLED' ? '1' : undefined),
}))
mock.module('~/helpers/billingApi', () => ({
  fetchBillingStatus: async () => ({ status: 'active' }),
  fetchBillingAuthPayload: async () => ({}),
  loginBillingSession: async () => token,
  fetchApiVersion: async () => ({ capabilities: [] }),
  requestPublishPass: async () => 'pass',
  reportManagedAccount: async (...args: unknown[]) => void reported.push(args),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { setWalletState } = await import('~/wallet/store')
const { BillingSessionProvider, useBillingSession } = await import('./BillingSessionContext')
const { writeBillingToken } = await import('./billingToken')

/** One entry per time a page that loads with `ensureSession` would load. */
const loads: (string | null)[] = []
const Page = () => {
  const { ensureSession } = useBillingSession()
  React.useEffect(() => {
    void ensureSession().then((t) => loads.push(t))
  }, [ensureSession])
  return null
}
const root = createRoot(document.body.appendChild(document.createElement('div')))
afterEach(async () => {
  await act(async () => root.unmount())
})

test('finding the managed account reports it once and loads nothing again', async () => {
  writeBillingToken(token)
  setWalletState({
    status: 'signed-in',
    session: {
      kind: 'seed-account',
      address: ADA,
      adminAddress: ADA,
      managedAddress: null,
      chain: { id: 1 },
      signMessage: async () => '0x',
      publishWallet: async () => ({}) as never,
    },
  })
  await act(async () =>
    root.render(
      <BillingSessionProvider>
        <Page />
      </BillingSessionProvider>,
    ),
  )
  expect(loads).toEqual([token])
  await act(async () => foundManaged(MANAGED))
  expect(reported).toEqual([[token, MANAGED]])
  expect(loads).toEqual([token])
})
