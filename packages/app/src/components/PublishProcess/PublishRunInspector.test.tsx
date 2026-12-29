// The run inspector offers only what this tab can do: Seed's Retry, Dismiss and Send again act on the
// run this tab has, and every tab reads the same saved row (0275, principle 15).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { PublishLockHolder, PublishProcessRecord } from '@seedprotocol/publish'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const did: string[] = []
let state: string
/** Which tab has the run; undefined while Seed reads the lock. */
let heldBy: PublishLockHolder | undefined
/** The rest of the saved row. */
let row: Partial<PublishProcessRecord>
/** The address the run publishes as, and the wallet registered in this tab. */
const RUN_AS = '0xAbCd000000000000000000000000000000001234'
let wallet: { publisherAddress: string } | null

/** The 5-second waits asked for (0304), run by `endWait` instead of the clock. */
const waits: (() => void)[] = []
const realSetTimeout = globalThis.setTimeout
globalThis.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) =>
  ms === 5_000 ? waits.push(run) : realSetTimeout(run, ms, ...rest)) as typeof setTimeout

const record = (): PublishProcessRecord => ({
  id: 4,
  seedLocalId: 'post-1',
  modelName: 'Post',
  status: 'in_progress',
  startedAt: 100,
  persistedSnapshot: JSON.stringify({ value: state, context: { address: RUN_AS } }),
  ...row,
})

const seed = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...seed,
  // As Seed's hook answers: the saved row's state stands in only for a run another tab holds, and an
  // ended row reads as its end with no run left.
  useItemPublishStatus: () => {
    const latestRecord = record()
    const ended = latestRecord.status === 'failed'
    return {
      latestRecord,
      heldBy,
      publishValue: ended ? 'failure' : heldBy === 'here' || heldBy === 'other-tab' ? state : undefined,
      publishProcess: heldBy === 'here' ? { getSnapshot: () => ({ value: state, context: {} }) } : null,
    }
  },
  publishLockHolder: () => (heldBy ? Promise.resolve(heldBy) : new Promise(() => {})),
  onPublishLockHolderChange: () => () => {},
  getPublishWallet: () => wallet,
  PublishManager: {
    getPublish: () => (heldBy === 'here' ? {} : undefined),
    retryAttestations: (id: string) => did.push(`retry ${id}`),
    giveUpPublish: (id: string) => did.push(`dismiss ${id}`),
    resolveAttestationAttempt: async (id: string) => void did.push(`resolve ${id}`),
  },
}))
const wallets = await import('~/wallet')
mock.module('~/wallet', () => ({ ...wallets, useWalletSession: () => null }))
const failure = await import('~/helpers/attestationFailure')
mock.module('~/helpers/attestationFailure', () => ({ ...failure, seedHasOpenAttempt: async () => false }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: PublishRunInspector } = await import('./PublishRunInspector')
const { usePublishRun } = await import('./usePublishRun')
const { usePublishLockHoldersHost } = await import('~/hooks/usePublishLockHolders')
const { NO_TAB_LINE } = await import('~/helpers/publishCardRun')

const ELSEWHERE = 'This run is waiting in another tab. Retry it there.'

/** The inspector, with the holders' host that `App` mounts. */
const Host = ({ gone = false }: { gone?: boolean }) => {
  usePublishLockHoldersHost(gone ? [] : [record()])
  return <PublishRunInspector seedLocalId="post-1" run={usePublishRun('post-1')} />
}

let root: ReturnType<typeof createRoot>
const settle = () => act(async () => void (await new Promise((done) => realSetTimeout(done, 10))))
const render = (gone = false) =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <Host gone={gone} />
      </MemoryRouter>,
    ),
  )
async function draw() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await render()
  await settle()
}
/** The 5 seconds a `'none'` is held back for go by. */
async function endWait() {
  await act(async () => waits.splice(0).forEach((run) => run()))
  await settle()
}
const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent)
const text = () => document.body.textContent!

beforeEach(() => {
  did.length = 0
  waits.length = 0
  heldBy = 'here'
  row = {}
  wallet = { publisherAddress: RUN_AS }
})
afterEach(async () => {
  // The holders outlive the page; a run no longer in progress is forgotten.
  await render(true)
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('a run waiting in this tab can be retried or dismissed', async () => {
  state = 'attestationFailureRecoverable'
  await draw()
  expect(buttons()).toEqual(['Retry', 'Dismiss'])
  expect(text()).not.toContain(ELSEWHERE)
  for (const b of document.querySelectorAll('button')) await act(async () => b.click())
  expect(did).toEqual(['retry post-1', 'dismiss post-1'])
})

test('one Seed can’t confirm offers Send again in this tab', async () => {
  state = 'attestationOutcomeUnknown'
  await draw()
  expect(buttons()).toContain('Send again')
})

for (const waiting of ['attestationFailureRecoverable', 'attestationOutcomeUnknown', 'retractionFailureRecoverable']) {
  test(`${waiting} in another tab has no buttons here, and says where it waits`, async () => {
    state = waiting
    heldBy = 'other-tab'
    await draw()
    expect(buttons()).toEqual([])
    expect(text()).toContain(ELSEWHERE)
  })

  for (const holder of ['none', undefined] as const) {
    test(`${waiting} with holder ${holder} has no buttons and names no tab`, async () => {
      state = waiting
      heldBy = holder
      await draw()
      expect(buttons()).toEqual([])
      expect(text()).not.toContain(ELSEWHERE)
      // Nor why, until the 'none' has lasted: it flashes while a lock moves (0304).
      for (const line of [NO_TAB_LINE.reload, NO_TAB_LINE.connect, NO_TAB_LINE.switchAccount(RUN_AS)]) {
        expect(text()).not.toContain(line)
      }
      expect(text()).not.toContain('Retry')
    })
  }

  test(`${waiting} that no tab picked up says so, with no buttons`, async () => {
    state = waiting
    heldBy = 'none'
    await draw()
    await endWait()
    expect(buttons()).toEqual([])
    expect(text()).toContain(NO_TAB_LINE.reload)
    expect(text()).not.toContain('Retry')
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('Attesting')
  })
}

test('with no wallet registered, a run no tab holds waits for the sign-in', async () => {
  state = 'attestationFailureRecoverable'
  heldBy = 'none'
  wallet = null
  await draw()
  await endWait()
  expect(text()).toContain(NO_TAB_LINE.connect)
  expect(text()).not.toContain(NO_TAB_LINE.reload)
})

test('with another account’s wallet, a run no tab holds names its own account', async () => {
  state = 'attestationFailureRecoverable'
  heldBy = 'none'
  wallet = { publisherAddress: '0x9999000000000000000000000000000000009999' }
  await draw()
  await endWait()
  expect(text()).toContain(NO_TAB_LINE.switchAccount(RUN_AS))
  expect(text()).not.toContain(NO_TAB_LINE.reload)
})

test('a run another tab picks up within the wait never says its tab closed', async () => {
  state = 'attestationFailureRecoverable'
  heldBy = 'none'
  await draw()
  heldBy = 'other-tab'
  await render()
  await endWait()
  expect(text()).toContain(ELSEWHERE)
  expect(text()).not.toContain(NO_TAB_LINE.reload)
})

test('a saved error names Retry only where Retry is', async () => {
  state = 'attestationOutcomeUnknown'
  row = { errorMessage: 'unconfirmed', errorCode: 'ATTESTATION_OUTCOME_UNKNOWN', errorStep: 'creatingAttestations' }
  await draw()
  expect(text()).toContain('We can’t tell yet whether this publish reached')
  expect(text()).toContain('Retry checks again.')
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  heldBy = 'none'
  await draw()
  await endWait()
  expect(text()).toContain('We can’t tell yet whether this publish reached')
  expect(text()).not.toContain('Retry')
})

test('a failed clear of removed fields says the version is published, in any tab', async () => {
  state = 'retractionFailureRecoverable'
  heldBy = 'none'
  await draw()
  expect(text()).toContain('This version is published, but the fields you cleared still show on the record.')
})

test('a working run in this tab can be stopped', async () => {
  state = 'creatingAttestations'
  await draw()
  expect(buttons()).toEqual(['Stop'])
})

test('a run that failed has nothing to stop, gone or still being saved', async () => {
  state = 'failure'
  row = { status: 'failed', errorStep: 'uploadingViaBundler', errorMessage: 'no' }
  heldBy = 'none'
  await draw()
  expect(buttons()).not.toContain('Stop')
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  row = {}
  heldBy = 'here'
  await draw()
  expect(buttons()).not.toContain('Stop')
})

test('a run working in another tab has no buttons here and isn’t called waiting', async () => {
  state = 'creatingAttestations'
  heldBy = 'other-tab'
  await draw()
  expect(buttons()).toEqual([])
  expect(text()).not.toContain(ELSEWHERE)
})
