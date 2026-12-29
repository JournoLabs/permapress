// What an author's menu makes for a name nobody has: an identity, or a stand-in the publication keeps (0246).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { OwnedIdentity, StandInKeeper } from '~/hooks/useOwnedIdentityRows'
import type { UnassignedAuthor } from '~/helpers/unassignedAuthor'
import type { LookupEntry } from '~/helpers/feedMapLookup'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
dom.window.Element.prototype.scrollIntoView = () => {}
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  NodeFilter: dom.window.NodeFilter,
  DOMParser: dom.window.DOMParser,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
  cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  IS_REACT_ACT_ENVIRONMENT: true,
})

const made: { displayName?: string; keptFor?: string }[] = []
mock.module('~/helpers/createIdentity', () => ({
  createIdentity: async (input: (typeof made)[number]) => {
    made.push(input)
    return { seedLocalId: 'made-local' }
  },
}))
mock.module('~/components/Identity/IdentityAvatar', () => ({ IdentityAvatar: () => null }))
let supportActive = false
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: supportActive }) }))

let on: string[]
mock.module('~/helpers/features', () => ({
  useFeature: (name: string) => on.includes(name),
  featureOn: (name: string) => on.includes(name),
  PERMAPRESS_ENV: 'development',
}))
let asked: string[]
mock.module('~/claim/useStandInClaims', () => ({
  useStandInClaims: (uids: string[]) => {
    asked = uids
    const claim = { state: { kind: 'claimed' }, claimer: { name: 'Lin A. Abara', wallet: null, path: '/lin' } }
    return { claims: new Map(uids.map((uid) => [uid, claim])), refresh: async () => {} }
  },
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: AuthorsSection } = await import('./AuthorsSection')

const PAPER: StandInKeeper = { ref: '0xpub', name: 'The Paper' }
const IDENTITIES: OwnedIdentity[] = [
  { ref: '0xme', name: 'Keith', published: true, seedUid: '0xme' },
  { ref: '0xlin', name: 'Lin Abara', published: true, seedUid: '0xlin', keptFor: '0xpub' },
]
let root: ReturnType<typeof createRoot>
let written: LookupEntry[] | null
const text = () => document.body.textContent ?? ''
const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (el) => el.getAttribute('aria-label') === name || el.textContent?.includes(name),
  )
const press = (name: string) => act(async () => button(name)!.click())

async function draw(
  keeper: StandInKeeper | null | undefined,
  { entries = [], unassigned = { mode: 'hold' } }: { entries?: LookupEntry[]; unassigned?: UnassignedAuthor } = {},
) {
  await act(async () =>
    root.render(
      <AuthorsSection
        feedNames={[{ value: 'Jane Doe', items: 2, newestIndex: 0 }]}
        heldNames={new Map()}
        entries={entries}
        onChange={(next) => void (written = next)}
        split={[]}
        onSplitChange={() => undefined}
        unassigned={unassigned}
        onUnassignedChange={() => undefined}
        saved={false}
        identities={IDENTITIES}
        keeper={keeper}
      />,
    ),
  )
}

beforeEach(() => {
  made.length = 0
  written = null
  supportActive = false
  on = ['stand-ins']
  asked = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => act(() => root.unmount()))

test('while stand-ins are off the menu makes an identity, and lists every identity as yours', async () => {
  await draw(undefined)
  await press('Identity for Jane Doe')
  expect(text()).toContain('New identity “Jane Doe”For someone without one yet. Published when you save.')
  expect(text()).not.toContain('ept byline')
  await press('New identity “Jane Doe”')
  expect(made).toEqual([{ displayName: 'Jane Doe', keptFor: undefined }])
  expect(written).toEqual([{ value: 'Jane Doe', refs: ['made-local'] }])
})

test('with a publication the menu makes a stand-in it keeps, and lists stand-ins apart', async () => {
  await draw(PAPER)
  await press('Identity for Jane Doe')
  expect([...document.querySelectorAll('[cmdk-group-heading]')].map((el) => el.textContent)).toEqual([
    'Your identities',
    'Kept bylines',
  ])
  expect(text()).toContain('Kept by The Paper until Jane Doe claims it with an identity of their own.')
  await press('New kept byline “Jane Doe”')
  expect(made).toEqual([{ displayName: 'Jane Doe', keptFor: '0xpub' }])
})

test('with no publication yet it asks for one, and makes nothing', async () => {
  await draw(null)
  await press('Identity for Jane Doe')
  expect(text()).toContain('Choose a publication to keep a byline.')
  expect(button('New ')).toBeUndefined()
})

test('support mode makes neither', async () => {
  supportActive = true
  await draw(PAPER)
  await press('Identity for Jane Doe')
  expect(text()).toContain('The owner creates publications and identities.')
  expect(button('New kept byline')).toBeUndefined()
})

test('a row that points to a stand-in names who keeps it', async () => {
  await draw(PAPER, { entries: [{ value: 'Jane Doe', refs: ['0xlin'] }] })
  expect(text()).toContain('Byline kept by The Paper')
})

test('a row whose kept byline was claimed says who claimed it', async () => {
  on = ['stand-ins', 'stand-in-claims']
  await draw(PAPER, { entries: [{ value: 'Jane Doe', refs: ['0xlin'] }, { value: 'Keith', refs: ['0xme'] }] })
  expect(text()).toContain('Claimed by Lin A. Abara')
  expect(text()).not.toContain('Byline kept by')
  expect(asked).toEqual(['0xlin'])
})

test('while claims are off, nothing is asked about them', async () => {
  await draw(PAPER, { entries: [{ value: 'Jane Doe', refs: ['0xlin'] }] })
  expect(asked).toEqual([])
})

test('claims off hides publishing under a new kept byline, except where it is the saved choice', async () => {
  await draw(PAPER)
  await press('When a new author appears in the feed')
  expect(text()).not.toContain('Publish under a new kept byline')
  await press('When a new author appears in the feed')
  await draw(PAPER, { unassigned: { mode: 'as_stand_in' } })
  expect(text()).toContain('Publish under a new kept byline')
  expect(text()).toContain('The Paper publishes a public identity for each new name')
  expect(text()).toContain('No post changes.')
})

test('claims on offers it', async () => {
  on = ['stand-ins', 'stand-in-claims']
  await draw(PAPER)
  await press('When a new author appears in the feed')
  expect(text()).toContain('Publish under a new kept byline')
})

test('claims without stand-ins offers nothing', async () => {
  on = ['stand-in-claims']
  await draw(undefined)
  await press('When a new author appears in the feed')
  expect(text()).not.toContain('kept byline')
})
