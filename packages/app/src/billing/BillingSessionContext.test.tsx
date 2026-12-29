// PP-0263: a billing status belongs to the token it was read for. One that answers after the author
// signed out or switched wallets isn't shown, and its 401 doesn't sign the new wallet out.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { BillingStatusResponse } from '~/helpers/billingApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
})
const ADA = '0x00000000000000000000000000000000000000a1'
const BEA = '0x00000000000000000000000000000000000000b2'
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 3600
const jwt = (sub: string) => `${b64({ alg: 'HS256' })}.${b64({ sub, exp })}.sig`

type Read = { token: string; resolve: (s: BillingStatusResponse) => void; reject: (err: Error) => void }
let address: string | null = ADA
let choseDisconnect = false
let reads: Read[] = []
/** The chain ids a login payload was asked for, and the messages the wallet was asked to sign. */
let payloadChains: (number | undefined)[] = []
let signed: string[] = []
const loginPayload = (address: string) => ({
  domain: 'app.example.com',
  address,
  statement: 'Please sign in.',
  uri: 'app.example.com',
  version: '1',
  chain_id: '1',
  nonce: 'n1',
  issued_at: '2026-12-28T00:00:00.000Z',
  expiration_time: '2026-12-28T00:10:00.000Z',
  invalid_before: '2026-12-27T23:50:00.000Z',
})
const signMessage = async (message: string) => {
  signed.push(message)
  return '0x'
}
mock.module('~/wallet', () => ({
  useWalletSession: () => (address ? { address, chain: { id: 1 }, signMessage } : null),
  useWalletStatus: () => (address ? 'signed-in' : 'signed-out'),
}))
mock.module('~/wallet/seedAccount', () => ({ connectedManagedAddress: async () => null }))
mock.module('~/helpers/toast', () => ({ failureToast: () => {} }))
mock.module('~/helpers/syncInAppWalletAuthToken', () => ({ readUserChoseDisconnect: () => choseDisconnect }))
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => false,
  readRuntimeEnv: (name: string) => (name === 'BILLING_ENABLED' ? '1' : undefined),
}))
mock.module('~/helpers/billingApi', () => ({
  fetchBillingStatus: (token: string) =>
    new Promise((resolve, reject) => reads.push({ token, resolve, reject })),
  fetchBillingAuthPayload: async (a: string, chainId?: number) => {
    payloadChains.push(chainId)
    return loginPayload(a)
  },
  loginBillingSession: async (payload: { address: string }) => jwt(payload.address),
  reportManagedAccount: async () => {},
  fetchApiVersion: async () => ({ capabilities: ['publish-allowance'] }),
  // The pass names the session it was asked for with.
  requestPublishPass: async (token: string) => `pass for ${token}`,
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { ApiError } = await import('~/helpers/permapressApi')
const { BillingSessionProvider, useBillingSession } = await import('./BillingSessionContext')
const { authorizePublish } = await import('~/helpers/publishPass')
const { readBillingToken, writeBillingToken } = await import('./billingToken')
const { createLoginMessage } = await import('~/wallet/loginMessage')
const { usePremiumEntitlement } = await import('~/hooks/usePremiumEntitlement')

let session: ReturnType<typeof useBillingSession>
let premium: ReturnType<typeof usePremiumEntitlement>
const Harness = () => {
  session = useBillingSession()
  premium = usePremiumEntitlement()
  return null
}
let root: ReturnType<typeof createRoot>
const draw = () =>
  act(async () =>
    root.render(
      <BillingSessionProvider>
        <Harness />
      </BillingSessionProvider>,
    ),
  )
const status = (s: string) => ({ status: s }) as unknown as BillingStatusResponse
const answer = (read: Read, value: BillingStatusResponse | Error) =>
  act(async () => (value instanceof Error ? read.reject(value) : read.resolve(value)))
/** Bea connects and signs in; Ada's read is still out. */
const switchToBea = async () => {
  address = BEA
  await draw()
  await act(async () => void (await session.refreshSession()))
}

beforeEach(async () => {
  localStorage.clear()
  address = ADA
  choseDisconnect = false
  reads = []
  payloadChains = []
  signed = []
  writeBillingToken(jwt(ADA))
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await draw()
  expect(reads.map((r) => r.token)).toEqual([jwt(ADA)])
})
afterEach(() => act(() => root.unmount()))

test('the status shows once it has been read', async () => {
  expect(session.loading).toBe(true)
  await answer(reads[0]!, status('active'))
  expect(session.status?.status).toBe('active')
  expect(premium).toMatchObject({ isPremium: true, reading: 'premium', loading: false })
})

test('a status that answers after signing out isn’t shown', async () => {
  address = null
  choseDisconnect = true
  await draw()
  expect(session.token).toBeNull()
  await answer(reads[0]!, status('active'))
  expect(session.status).toBeNull()
  expect(premium.isPremium).toBe(false)
  expect(session.loading).toBe(false)
})

test('the last wallet’s status isn’t shown for the next one, nor ends its loading', async () => {
  await switchToBea()
  await answer(reads[0]!, status('active'))
  expect(session).toMatchObject({ sessionAddress: BEA, status: null, loading: true })
  await answer(reads[1]!, status('none'))
  expect(session.status?.status).toBe('none')
  expect(premium).toMatchObject({ isPremium: false, reading: 'never', loading: false })
})

test('answering last, it doesn’t replace the next wallet’s', async () => {
  await switchToBea()
  await answer(reads[1]!, status('none'))
  await answer(reads[0]!, status('active'))
  expect(session.status?.status).toBe('none')
})

test('a late 401 for the last wallet doesn’t sign the next one out', async () => {
  await switchToBea()
  await answer(reads[0]!, new ApiError('Invalid token', 401))
  expect(session).toMatchObject({ token: jwt(BEA), error: null })
  expect(readBillingToken()).toBe(jwt(BEA))
})

test('a 401 for the current token still ends the session, and says why', async () => {
  await answer(reads[0]!, new ApiError('Invalid token', 401))
  expect(session).toMatchObject({ token: null, status: null, error: 'Invalid token' })
  expect(readBillingToken()).toBeNull()
})

test('a failed read is a failure, not “never Premium”', async () => {
  await answer(reads[0]!, new ApiError('Status failed (503)', 503))
  expect(session).toMatchObject({ token: jwt(ADA), status: null, error: 'Status failed (503)' })
  expect(premium.reading).toBe('failed')
})

test('signing in asks the wallet to sign the payload’s message, for its own chain', async () => {
  await switchToBea()
  expect(payloadChains).toEqual([1])
  expect(signed).toEqual([createLoginMessage(loginPayload(BEA))])
  expect(readBillingToken()).toBe(jwt(BEA))
})

test('a publish asks for its pass with the wallet connected now, signing in if it has to', async () => {
  const request = {
    payment: { storage: { uploadTo: 'operator' } },
    getEstimate: async () => ({}),
  } as unknown as Parameters<typeof authorizePublish>[0]
  expect(await authorizePublish(request)).toEqual({ token: `pass for ${jwt(ADA)}` })
  expect(signed).toEqual([])
  address = BEA
  await draw()
  let pass: unknown
  await act(async () => {
    pass = await authorizePublish(request)
  })
  expect(pass).toEqual({ token: `pass for ${jwt(BEA)}` })
  expect(signed).toHaveLength(1)
})
