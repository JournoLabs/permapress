// Retry and Send again hand Seed the signed-in wallet, which can take a moment to make. A sign-out or
// another account in that moment must not send the run with the wallet that was there at the click.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { PublishWallet } from '@seedprotocol/publish'
import type { WalletSession } from '~/wallet'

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

/** The address the run publishes as. */
const RUN_AS = '0xAbCd000000000000000000000000000000001234'
let sent: { call: 'retry' | 'send again'; seedLocalId: string; wallet: unknown }[] = []

const seed = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...seed,
  useItemPublishStatus: () => ({
    latestRecord: undefined,
    heldBy: 'here',
    publishValue: 'attestationOutcomeUnknown',
    publishProcess: { getSnapshot: () => ({ value: 'attestationOutcomeUnknown', context: { address: RUN_AS } }) },
  }),
  PublishManager: {
    retryAttestations: (seedLocalId: string, wallet: unknown) => void sent.push({ call: 'retry', seedLocalId, wallet }),
    resolveAttestationAttempt: async (seedLocalId: string, _how: unknown, wallet: unknown) =>
      void sent.push({ call: 'send again', seedLocalId, wallet }),
  },
}))
const failure = await import('~/helpers/attestationFailure')
mock.module('~/helpers/attestationFailure', () => ({ ...failure, seedHasOpenAttempt: async () => false }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { resetWalletState, setWalletState } = await import('~/wallet/store')
const { usePublishRun } = await import('./usePublishRun')

/** A session whose wallets are made when `finish` is called, with the publisher each was asked for. */
function slowSession(address: string) {
  const asked: (string | null | undefined)[] = []
  const made = { signer: { address } } as unknown as PublishWallet
  const waiting: (() => void)[] = []
  const session = {
    kind: 'seed-account',
    address,
    adminAddress: address,
    managedAddress: null,
    chain: null,
    signMessage: async () => '0x',
    publishWallet: (publisherAddress) => {
      asked.push(publisherAddress)
      return new Promise((resolve) => waiting.push(() => resolve(made)))
    },
  } satisfies WalletSession as WalletSession
  return { session, asked, made, finish: () => act(async () => waiting.splice(0).forEach((resolve) => resolve())) }
}
const signIn = (session: WalletSession) => act(async () => setWalletState({ status: 'signed-in', session }))
const signOut = () => act(async () => setWalletState({ status: 'signed-out', session: null }))

let run: ReturnType<typeof usePublishRun>
const Host = () => {
  run = usePublishRun('post-1')
  return null
}
let root: ReturnType<typeof createRoot>

beforeEach(async () => {
  sent = []
  resetWalletState()
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<Host />))
})
afterEach(async () => {
  await act(async () => root.unmount())
})

const PRESSES = [
  ['retry', () => run.retry()],
  ['send again', () => run.sendAgain()],
] as const

for (const [call, press] of PRESSES) {
  test(`${call} passes Seed the wallet for the run's address`, async () => {
    const ada = slowSession('0xada')
    await signIn(ada.session)
    await act(async () => press())
    expect(ada.asked).toEqual([RUN_AS])
    expect(sent).toEqual([])
    await ada.finish()
    expect(sent).toEqual([{ call, seedLocalId: 'post-1', wallet: ada.made }])
  })

  test(`${call} does nothing when the account changed while its wallet was being made`, async () => {
    const ada = slowSession('0xada')
    await signIn(ada.session)
    await act(async () => press())
    await signIn(slowSession('0xbea').session)
    await ada.finish()
    expect(sent).toEqual([])
  })

  test(`${call} does nothing after a sign-out while its wallet was being made`, async () => {
    const ada = slowSession('0xada')
    await signIn(ada.session)
    await act(async () => press())
    await signOut()
    await ada.finish()
    expect(sent).toEqual([])
  })

  test(`${call} signed out asks Seed at once, with no wallet`, () => {
    press()
    expect(sent).toEqual([{ call, seedLocalId: 'post-1', wallet: undefined }])
  })
}
