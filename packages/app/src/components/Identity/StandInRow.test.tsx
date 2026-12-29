// The owner's row for a kept byline: what each state of its claim says and offers (0348).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { StandInClaimState } from '~/claim/standInClaims'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/identities' })
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
dom.window.HTMLElement.prototype.scrollIntoView = () => {}
dom.window.HTMLElement.prototype.hasPointerCapture = () => false
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  NodeFilter: dom.window.NodeFilter,
  DocumentFragment: dom.window.DocumentFragment,
  MutationObserver: dom.window.MutationObserver,
  CustomEvent: dom.window.CustomEvent,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
  ResizeObserver: ResizeObserverStub,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const uid = (n: string) => `0x${n.repeat(64)}`
const [STAND_IN, PUB, ROSA, KEPT_TOO, GONE, JANE] = [uid('1'), uid('2'), uid('3'), uid('4'), uid('5'), uid('6')]
const KEY = `0x${'17'.repeat(32)}`
const LINK = `https://app.example.com/claim/${uid('a')}#${KEY}`
// 26 Dec 2026, noon UTC.
const AT = 1798286400

type Row = Record<string, unknown> & { seedLocalId: string; seedUid?: string }
const standIn: Row = { seedLocalId: 'L1', seedUid: STAND_IN, displayName: 'Jane Doe', keptFor: PUB, versionsCount: 1, attestationCreatedAt: Date.UTC(2026, 9, 3, 12) }
let identities: Row[] = []
let state: StandInClaimState | Error = { kind: 'none', givenBack: null }
let flags = new Set<string>()
let reads: string[][] = []
let published = true
const sent: string[] = []
let onAsk: () => Promise<{ askUid: string; link: string }>

const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({
  ...seedReact,
  useItems: ({ modelName }: { modelName: string }) => ({
    items: modelName === 'Publication' ? [{ seedLocalId: 'P1', seedUid: PUB, name: 'Saltline Press' }] : identities,
    isLoading: false,
  }),
  useItem: () => ({ item: undefined }),
}))
mock.module('~/wallet', () => ({ useWalletSession: () => null }))
mock.module('~/helpers/features', () => ({
  useFeature: (name: string) => flags.has(name),
  featureOn: (name: string) => flags.has(name),
  PERMAPRESS_ENV: 'development',
}))
mock.module('~/helpers/easSync', () => ({ useEasPullOnView: () => {}, useEasSyncInProgress: () => false }))
mock.module('~/helpers/trash', () => ({
  useTrashItems: () => ({}),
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
mock.module('~/hooks/useRevokedSeeds', () => ({
  useRevokedSeeds: () => new Map([[GONE, 1]]),
  useSeedRevocations: () => ({ answered: true, known: new Map() }),
}))
mock.module('~/hooks/useRunHold', () => ({ useRunHold: () => null }))
mock.module('~/helpers/createIdentity', () => ({ createIdentity: async () => undefined }))
mock.module('~/components/Identity/IdentityAvatar', () => ({ IdentityAvatar: () => null, default: () => null }))
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: false }) }))
mock.module('~/helpers/publicHost', () => ({ publicHostOrigin: 'https://host.example.com' }))
mock.module('~/claim/claimCost', () => ({ useClaimCost: (_: unknown, what: string) => `About $0.01 to ${what}.` }))
mock.module('~/helpers/hostListings', () => ({
  hostIdentities: async () =>
    new Map([
      [JANE, { seedUid: JANE, attester: `0x${'0b'.repeat(20)}`, timeCreated: 1, data: { displayName: 'Jane D.' } }],
      [ROSA, { seedUid: ROSA, attester: `0x${'0a'.repeat(20)}`, timeCreated: 1, data: { displayName: 'Rosa Quint' } }],
    ]),
}))
mock.module('~/claim/standInClaims', () => ({
  readStandInClaims: async (uids: string[]) => {
    reads.push([...uids])
    if (state instanceof Error) throw state
    return new Map(uids.map((id) => [id, state]))
  },
  askToClaim: async (id: string) => {
    sent.push(`ask ${id}`)
    return onAsk()
  },
  claimForOwnIdentity: async (id: string, identity: string) => void sent.push(`own ${id} ${identity}`),
  endAsOwner: async (id: string) => void sent.push(`end ${id}`),
  cancelAsk: async (id: string) => void sent.push(`cancel ${id}`),
}))
const toast = { text: '', undo: () => {}, close: async () => {} }
mock.module('~/helpers/toast', () => ({
  outcomeToast: (text: string) => void (toast.text = text),
  failureToast: (text: string) => void (toast.text = text),
  undoAfterToast: () => {},
  noticeToast: () => {},
  // Four seconds, as the real one: what `commit` does is what the test watches.
  delayedCommitToast: (t: { text: string; commit: () => Promise<void>; undone: () => void }) => {
    toast.text = t.text
    toast.undo = t.undone
    toast.close = t.commit
  },
}))
const copied: string[] = []
Object.defineProperty(dom.window.navigator, 'clipboard', {
  value: { writeText: async (text: string) => void copied.push(text) },
})

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: IdentitiesPage } = await import('~/pages/IdentitiesPage')

let root: ReturnType<typeof createRoot>
async function draw() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<MemoryRouter><IdentitiesPage /></MemoryRouter>))
  await act(async () => {})
}
const section = () => document.querySelector('section')!
const text = () => section().textContent!.replace(/\s+/g, ' ')
const dialog = () => document.querySelector('[role=dialog]')
const visible = (el: Element) => el.textContent!.trim()
const actions = () =>
  [...section().querySelectorAll('[data-claim-actions] button, [data-claim-actions] a')].map(visible)
async function press(label: string, within: ParentNode = document) {
  const button = [...within.querySelectorAll('button, a, [role=menuitem]')].find((b) => visible(b).startsWith(label))
  if (!button) throw new Error(`no ${label}`)
  await act(async () => {
    if (button.getAttribute('aria-haspopup') === 'menu') {
      ;(button as HTMLElement).focus()
      button.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    } else (button as HTMLElement).click()
  })
  await act(async () => {})
}

beforeEach(() => {
  identities = [
    { seedLocalId: 'L3', seedUid: ROSA, displayName: 'Rosa Quint', versionsCount: 1 },
    { seedLocalId: 'L7', displayName: 'A draft', versionsCount: 1 },
    { seedLocalId: 'L4', seedUid: KEPT_TOO, displayName: 'Pat Imani', keptFor: PUB, versionsCount: 1 },
    { seedLocalId: 'L5', seedUid: GONE, displayName: 'Unpublished', versionsCount: 1 },
  ]
  identities = [standIn, ...identities.filter((i) => i.seedUid !== KEPT_TOO)]
  state = { kind: 'none', givenBack: null }
  flags = new Set(['stand-ins', 'stand-in-claims'])
  reads = []
  published = true
  sent.length = copied.length = 0
  toast.text = ''
  onAsk = async () => {
    state = { kind: 'asked', askUids: [uid('a')], askedAt: AT, link: LINK }
    return { askUid: uid('a'), link: LINK }
  }
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

const ASK = 'Ask Jane Doe to claim it'
const OWN = 'It’s one of mine'
const asked = (link: string | null): StandInClaimState => ({ kind: 'asked', askUids: [uid('a')], askedAt: AT, link })
const claimed = (own = false): StandInClaimState => ({
  kind: 'claimed',
  identityUid: own ? ROSA : JANE,
  claimUid: uid('c'),
  claimedAt: AT,
  own,
  askUids: [],
})

test('nobody asked', async () => {
  await draw()
  expect(text()).toContain('Kept by Saltline Press since 3 Oct 2026. Not claimed.')
  expect(actions()).toEqual([ASK, OWN])
  expect(reads).toEqual([[STAND_IN]])
})

test('one read for the whole list', async () => {
  identities.push({ seedLocalId: 'L4', seedUid: KEPT_TOO, displayName: 'Pat Imani', keptFor: PUB, versionsCount: 1 })
  await draw()
  expect(reads).toEqual([[STAND_IN, KEPT_TOO]])
})

test('given back', async () => {
  state = { kind: 'none', givenBack: { identityUid: JANE, at: AT } }
  await draw()
  expect(text()).toContain('Jane D. gave it back 26 Dec 2026. Not claimed.')
  expect(actions()).toEqual([ASK, OWN])
})

test('a draft offers nothing', async () => {
  identities = [{ ...standIn, seedUid: undefined, attestationCreatedAt: undefined }]
  published = false
  await draw()
  expect(text()).toContain('Local only')
  expect(actions()).toEqual([])
  expect(reads).toEqual([])
})

test('asked, with the link here', async () => {
  state = asked(LINK)
  await draw()
  expect(text()).toContain('Asked to claim 26 Dec 2026. Waiting for Jane Doe.')
  expect(actions()).toEqual(['Copy link', 'Cancel ask'])
  await press('Copy link')
  expect(copied).toEqual([LINK])
  expect(toast.text).toBe('Link copied.')
})

test('asked from another device', async () => {
  state = asked(null)
  await draw()
  expect(text()).toContain('Asked to claim 26 Dec 2026. The link isn’t on this device.')
  expect(actions()).toEqual(['Ask again', 'Cancel ask'])
})

test('claimed', async () => {
  state = claimed()
  await draw()
  expect(text()).toContain('Claimed by Jane D. · 0x0b0b…0b0b · 26 Dec 2026.')
  expect(actions()).toEqual(['View page', 'End the claim'])
  expect(section().querySelector('[data-claim-actions] a')!.getAttribute('href')).toBe(
    'https://host.example.com/identities/jane-d-66666666',
  )
})

test('claimed for an identity of the owner’s own', async () => {
  state = claimed(true)
  await draw()
  expect(text()).toContain('Claimed by Rosa Quint, your identity · 26 Dec 2026.')
})

test('the read failed', async () => {
  state = new Error('indexer down')
  await draw()
  expect(text()).toContain('Kept by Saltline Press since 3 Oct 2026.')
  expect(text()).not.toContain('Not claimed')
  expect(actions()).toEqual(['Try again'])
  state = asked(LINK)
  await press('Try again')
  expect(text()).toContain('Waiting for Jane Doe.')
})

test('with stand-in-claims off the row is today’s', async () => {
  flags.delete('stand-in-claims')
  await draw()
  expect(text()).toContain('Kept by Saltline Press since 3 Oct 2026. Not claimed.')
  expect(actions()).toEqual([])
  expect(reads).toEqual([])
})

test('asking, and copying is its own click', async () => {
  await draw()
  await press(ASK)
  const words = dialog()!.textContent!
  expect(words).toContain(
    'Your wallet records the ask now. When Jane Doe agrees, their identity is shown on your posts by Jane Doe and on your next ones. No post changes.',
  )
  expect(words).toContain(
    'Send the link however you reach Jane Doe. One wallet can use it, once. If the wrong person claims it, you can end the claim.',
  )
  expect(words).toContain('About $0.01 to record the ask.')
  await press('Sign', dialog()!)
  expect(sent).toEqual([`ask ${STAND_IN}`])
  expect(dialog()!.textContent).toContain('Send Jane Doe the link')
  expect(copied).toEqual([])
  expect(document.body.innerHTML).not.toContain(KEY.slice(2))
  await press('Copy link', dialog()!)
  expect(copied).toEqual([LINK])
  expect(dialog()).toBeNull()
  expect(text()).toContain('Waiting for Jane Doe.')
  expect(document.body.innerHTML).not.toContain(KEY.slice(2))
})

test('asking twice says the first link stops', async () => {
  const stops = 'The link you sent before stops working.'
  await draw()
  await press(ASK)
  expect(dialog()!.textContent).not.toContain(stops)
  await press('Cancel', dialog()!)
  await act(async () => root.unmount())
  state = asked(null)
  await draw()
  await press('Ask again')
  expect(dialog()!.textContent).toContain(stops)
})

test('a timed-out ask is read back', async () => {
  onAsk = async () => {
    state = asked(null)
    throw new Error('Timed out waiting for the receipt.')
  }
  await draw()
  await press(ASK)
  await press('Sign', dialog()!)
  expect(dialog()!.textContent).toContain('Timed out waiting for the receipt.')
  await press('Cancel', dialog()!)
  expect(text()).toContain('The link isn’t on this device.')
})

test('End the claim waits for Undo', async () => {
  state = claimed()
  await draw()
  await press('End the claim')
  expect(sent).toEqual([])
  expect(text()).toContain('Not claimed.')
  expect(actions()).toEqual([])
  expect(toast.text).toBe('Claim ended. Saltline Press’s posts by Jane Doe show the kept byline again.')
  await act(async () => toast.undo())
  expect(sent).toEqual([])
  expect(text()).toContain('Claimed by Jane D.')
  await press('End the claim')
  state = { kind: 'none', givenBack: null }
  await act(async () => toast.close())
  expect(sent).toEqual([`end ${STAND_IN}`])
  expect(actions()).toEqual([ASK, OWN])
})

test('Cancel ask waits for Undo', async () => {
  state = asked(LINK)
  await draw()
  await press('Cancel ask')
  expect(toast.text).toBe('Ask cancelled. The link no longer works.')
  expect(sent).toEqual([])
  await act(async () => toast.undo())
  expect(actions()).toEqual(['Copy link', 'Cancel ask'])
  await press('Cancel ask')
  await act(async () => toast.close())
  expect(sent).toEqual([`cancel ${STAND_IN}`])
})

test('That’s lists only my published identities', async () => {
  identities.push({ seedLocalId: 'L4', seedUid: KEPT_TOO, displayName: 'Pat Imani', keptFor: PUB, versionsCount: 1 })
  await draw()
  await press(OWN)
  expect([...document.querySelectorAll('[role=menuitem]')].map(visible)).toEqual(['That’s Rosa Quint'])
  await press('That’s Rosa Quint')
  expect(dialog()!.textContent).toContain(
    'Your wallet records the claim now. Rosa Quint is shown on your posts by Jane Doe and on your next ones. No post changes. You can end the claim later.',
  )
  await press('Sign', dialog()!)
  expect(sent).toEqual([`own ${STAND_IN} ${ROSA}`])
  expect(dialog()).toBeNull()
})
