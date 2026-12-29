// A run's page offers the way on for a run waiting for Retry (0275): a section or clip has no other.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { PublishProcessRecord } from '@seedprotocol/publish'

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
let record: PublishProcessRecord
/** The seed's newest row, when it isn't `record`. */
let newer: PublishProcessRecord | undefined
/** Which tab has the run: Seed's Retry and Dismiss do nothing in any other. */
let heldBy: 'here' | 'other-tab' | 'none'
/** What `usePublishLockHolders` shows: a `'none'` once it has lasted (0304). */
let shown: Map<string, string>
let attemptOpen: boolean

const seed = await import('@seedprotocol/publish')
const stateOf = (row: PublishProcessRecord) => JSON.parse(row.persistedSnapshot).value as string
mock.module('@seedprotocol/publish', () => ({
  ...seed,
  usePublishProcessById: () => ({ record, isLoading: false }),
  useItemPublishStatus: () => {
    const latestRecord = newer ?? record
    const value = stateOf(latestRecord)
    return {
      latestRecord,
      heldBy,
      publishValue: heldBy === 'none' && latestRecord.status === 'in_progress' ? undefined : value,
      publishProcess: heldBy === 'here' ? { getSnapshot: () => ({ value, context: {} }) } : null,
    }
  },
  PublishManager: {
    retryAttestations: (id: string) => did.push(`retry ${id}`),
    giveUpPublish: (id: string) => did.push(`dismiss ${id}`),
    resolveAttestationAttempt: async (id: string, how: object) => void did.push(`resolve ${id} ${JSON.stringify(how)}`),
  },
}))
const lockHolders = await import('~/hooks/usePublishLockHolders')
mock.module('~/hooks/usePublishLockHolders', () => ({
  ...lockHolders,
  usePublishLockHolders: () => shown,
  usePublishWalletAddresses: () => new Set<string>(),
}))
mock.module('@seedprotocol/react', () => ({ useEasSyncProcessById: () => ({ record: null, isLoading: false }) }))
const wallets = await import('~/wallet')
mock.module('~/wallet', () => ({ ...wallets, useWalletSession: () => null }))
const failure = await import('~/helpers/attestationFailure')
mock.module('~/helpers/attestationFailure', () => ({ ...failure, seedHasOpenAttempt: async () => attemptOpen }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes } = await import('react-router')
const { default: ActivityDetailPage } = await import('./ActivityDetailPage')
const { NO_TAB_LINE } = await import('~/helpers/publishCardRun')

const clip = (value: string, over: Partial<PublishProcessRecord> = {}): PublishProcessRecord => ({
  id: 4,
  seedLocalId: 'clip-1',
  modelName: 'PortfolioClip',
  status: 'in_progress',
  startedAt: 100,
  persistedSnapshot: JSON.stringify({ value }),
  ...over,
})

let root: ReturnType<typeof createRoot>
async function draw() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={['/activity/publish/4']}>
        <Routes>
          <Route path="/activity/:processType/:recordId" element={<ActivityDetailPage />} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  await act(async () => void (await new Promise((done) => setTimeout(done, 10))))
}
const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent)
const press = (label: string) =>
  act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!.click())
const text = () => document.body.textContent!

beforeEach(() => {
  did.length = 0
  newer = undefined
  heldBy = 'here'
  shown = new Map()
  attemptOpen = false
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('a parked clip can be retried or dismissed from its page', async () => {
  record = clip('attestationFailureRecoverable')
  await draw()
  expect(buttons()).toEqual(['Retry', 'Dismiss'])
  expect(text()).toContain('Nothing from this run can still land.')
  await press('Retry')
  await press('Dismiss')
  expect(did).toEqual(['retry clip-1', 'dismiss clip-1'])
})

test('while its attestation may still land, Retry is the only way on', async () => {
  attemptOpen = true
  record = clip('attestationFailureRecoverable')
  await draw()
  expect(buttons()).toEqual(['Retry'])
})

test('one Seed can’t confirm offers Send again', async () => {
  attemptOpen = true
  record = clip('attestationOutcomeUnknown')
  await draw()
  expect(buttons()).toEqual(['Retry', 'Send again'])
  await press('Send again')
  expect(did).toEqual(['resolve clip-1 {"resend":true}'])
})

test('a row with no error of its own says why it waits', async () => {
  record = clip('retractionFailureRecoverable')
  await draw()
  expect(buttons()).toEqual(['Retry'])
  expect(text()).toContain('This version is published, but the fields you cleared still show on the record.')
})

test('an older run’s page doesn’t act on the seed’s newer one', async () => {
  record = clip('attestationFailureRecoverable')
  newer = clip('attestationFailureRecoverable', { id: 9, startedAt: 200 })
  await draw()
  expect(buttons()).toEqual([])
})

test('a run another tab holds is retried there', async () => {
  heldBy = 'other-tab'
  record = clip('attestationFailureRecoverable')
  await draw()
  expect(buttons()).toEqual([])
  expect(text()).toContain('This run is waiting in another tab. Retry it there.')
})

test('a run no tab picked up says so, and nothing on its page names Retry', async () => {
  heldBy = 'none'
  record = clip('attestationOutcomeUnknown', {
    errorMessage: 'unconfirmed',
    errorCode: 'ATTESTATION_OUTCOME_UNKNOWN',
    errorStep: 'creatingAttestations',
  })
  await draw()
  // While the lock may still be moving, no line yet.
  expect(text()).not.toContain(NO_TAB_LINE.reload)
  expect(text()).not.toMatch(/retry/i)
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  shown.set('clip-1', 'none')
  await draw()
  expect(buttons()).toEqual([])
  expect(text()).toContain(NO_TAB_LINE.reload)
  expect(text()).toContain('We can’t tell yet whether this publish reached')
  expect(text()).toContain('Not confirmed yet')
  expect(text()).not.toMatch(/retry/i)
})

test('one with no error of its own says why it failed, without Retry', async () => {
  heldBy = 'none'
  shown.set('clip-1', 'none')
  record = clip('attestationFailureRecoverable')
  await draw()
  expect(text()).toContain('The signature did not land.')
  expect(text()).toContain(NO_TAB_LINE.reload)
  expect(text()).not.toMatch(/retry/i)
})

test('a run this tab can retry still says to click Retry', async () => {
  record = clip('attestationFailureRecoverable', { errorMessage: 'reverted', errorStep: 'creatingAttestations' })
  await draw()
  expect(text()).toContain('Attestation failed — click Retry')
  expect(text()).toContain('Retry available at')
})

test('a working run and an ended one have nothing to retry', async () => {
  record = clip('creatingAttestations')
  await draw()
  expect(buttons()).toEqual([])
  await act(async () => root.unmount())
  record = clip('failure', { status: 'failed', errorStep: 'creatingAttestations', errorMessage: 'execution reverted' })
  await draw()
  expect(buttons()).toEqual([])
})
