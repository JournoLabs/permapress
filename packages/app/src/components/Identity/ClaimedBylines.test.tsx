// An identity's own page lists the bylines it claimed, and gives one back behind Undo (0348).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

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
const uid = (n: string) => `0x${n.repeat(64)}`
const [JANE, STAND_IN, MOVED_ON] = [uid('6'), uid('1'), uid('2')]
let flagsOff: string[] = []
let holds: string[] | Error
const did: string[] = []
const claimed = (identityUid: string) => ({ kind: 'claimed', identityUid, claimUid: uid('c'), claimedAt: 1798286400, own: false, askUids: [] })

mock.module('~/helpers/features', () => ({
  useFeature: (name: string) => !flagsOff.includes(name),
  featureOn: (name: string) => !flagsOff.includes(name),
  PERMAPRESS_ENV: 'development',
}))
mock.module('~/helpers/hostListings', () => ({
  hostClaimedBy: async () => {
    if (holds instanceof Error) throw holds
    return holds
  },
}))
mock.module('~/claim/standInClaims', () => ({
  readStandInClaims: async (uids: string[]) =>
    new Map(uids.map((id) => [id, id === MOVED_ON ? claimed(uid('9')) : claimed(JANE)])),
  giveBack: async (id: string) => {
    did.push(id)
    holds = []
  },
}))
mock.module('~/claim/keptByline', () => ({
  readKeptByline: async () => ({ name: 'Jane Doe', publicationName: 'Saltline Press', accent: '#445566', posts: [] }),
}))
const toast = { text: '', undo: () => {}, close: async () => {} }
mock.module('~/helpers/toast', () => ({
  outcomeToast: () => {},
  failureToast: () => {},
  delayedCommitToast: (t: { text: string; commit: () => Promise<void>; undone: () => void }) => {
    toast.text = t.text
    toast.undo = t.undone
    toast.close = t.commit
  },
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: ClaimedBylines } = await import('./ClaimedBylines')
let root: ReturnType<typeof createRoot>
async function draw() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<ClaimedBylines identityUid={JANE} name="Jane D." />))
  await act(async () => void (await new Promise((done) => setTimeout(done, 10))))
}
const text = () => document.body.textContent!
const button = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)

beforeEach(() => {
  flagsOff = []
  holds = [STAND_IN, MOVED_ON]
  did.length = 0
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('lists what the identity claimed, and gives it back once Undo has passed', async () => {
  await draw()
  expect(text()).toContain('Claimed bylines')
  expect(text()).toContain('Saltline Press’s posts by Jane Doe name Jane D. since 26 Dec 2026.')
  expect(document.querySelectorAll('li')).toHaveLength(1)
  await act(async () => button('Give back the byline')!.click())
  expect(toast.text).toStartWith('Byline given back.')
  expect(button('Give back the byline')).toBeUndefined()
  await act(async () => toast.undo())
  expect(did).toEqual([])
  await act(async () => button('Give back the byline')!.click())
  await act(async () => toast.close())
  expect(did).toEqual([uid('c')])
  expect(text()).toBe('')
})

test('nothing for an identity that claimed none, or with either flag off', async () => {
  holds = []
  await draw()
  expect(text()).toBe('')
  holds = [STAND_IN]
  for (const flag of ['stand-in-claims', 'stand-ins']) {
    await act(async () => root.unmount())
    flagsOff = [flag]
    await draw()
    expect(text()).toBe('')
  }
})

test('a read that failed says so, and tries again', async () => {
  holds = new Error('indexer down')
  await draw()
  expect(text()).toContain('Couldn’t read this identity’s claimed bylines.')
  holds = [STAND_IN]
  await act(async () => button('Try again')!.click())
  await act(async () => {})
  expect(text()).toContain('Jane Doe')
})
