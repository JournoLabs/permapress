// The claim and point sheet: which handle and page it acts on, and what it offers.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { HandleRow, HandlesList } from '~/helpers/handlesApi'
import type { HandleSheetIntent } from './HandleSheet'
import type { HandlesData } from './useHandles'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
dom.window.matchMedia = (() => ({ matches: false })) as never
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const uid = (n: number) => `0x${String(n).repeat(64)}`
const [ONE, TWO, AWAY] = [uid(1), uid(2), uid(3)]
/** Names by uid; one missing hasn't loaded. */
let names: Record<string, string> = {}
/** What this device knows of each page: when it was unpublished, or null for on the host. */
let known = new Map<string, number | null>()
const bought: { handle: string; seedUid: string }[] = []
const pointed: string[] = []
const toasts: { text: string; undo: boolean }[] = []

const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({
  ...seedReact,
  useItemProperty: ({ propertyName, seedUid }: { propertyName: string; seedUid?: string }) => ({
    property: propertyName === 'name' && seedUid && names[seedUid] ? { value: names[seedUid] } : undefined,
  }),
}))
const api = await import('~/helpers/handlesApi')
mock.module('~/helpers/handlesApi', () => ({
  ...api,
  checkHandle: async (_t: string, handle: string) => ({ handle, answer: 'available', reason: null }),
  buyHandle: async (_t: string, handle: string, seedUid: string) => (bought.push({ handle, seedUid }), { url: '#' }),
  pointHandle: async (_t: string, _handle: string, seedUid: string) => (pointed.push(seedUid), {}),
}))
const billing = await import('~/helpers/billingUrls')
mock.module('~/helpers/billingUrls', () => ({ ...billing, openStripeUrl: () => {} }))
mock.module('~/helpers/toast', () => ({
  outcomeToast: (text: string) => toasts.push({ text, undo: false }),
  undoAfterToast: ({ text }: { text: string }) => toasts.push({ text, undo: true }),
  failureToast: () => {},
}))
const pages = [ONE, TWO].map((seedUid) => ({ seedUid, seedLocalId: `local-${seedUid}` }))
mock.module('~/hooks/useOwnedList', () => ({
  useOwnedItems: (model: string) => ({ items: model === 'Publication' ? pages : [], isLoading: false }),
}))
mock.module('~/helpers/easSync', () => ({ useEasSyncInProgress: () => false }))
mock.module('~/hooks/useRevokedSeeds', () => ({
  useRevokedSeeds: () => new Map([...known].filter(([, at]) => at != null)),
  useSeedRevocations: () => ({ answered: true, known }),
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { HandleSheet } = await import('./HandleSheet')

const list = { handles: [], included: 0, used: 0, purchaseAvailable: true } as HandlesList
const handles = { token: 't', list, standing: 'none', refresh: async () => list } as unknown as HandlesData
const row = (seedUid: string, changesLeft = 3): HandleRow => ({
  handle: 'ada',
  seedUid,
  schema: 'publication',
  kind: 'bought',
  claimedAt: '2026-11-09T00:00:00Z',
  retiredAt: null,
  opensUntil: null,
  changesLeft,
  nextChangeOn: changesLeft ? null : '2027-03-04T12:00:00Z',
})

let root: ReturnType<typeof createRoot>
let host: HTMLElement
const draw = async (intent: HandleSheetIntent | null) => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <HandleSheet intent={intent} handles={handles} onClose={() => {}} />
      </MemoryRouter>,
    ),
  )
  // Past the field's pause before it asks the API.
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 270))))
}
const field = () => host.querySelector<HTMLInputElement>('#handle-sheet-field')!
const radios = () => [...host.querySelectorAll<HTMLInputElement>('input[type=radio]')]
const picked = () => radios().map((r) => r.checked)
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)
const press = (el: HTMLElement) => act(async () => el.click())
const said = () => host.textContent ?? ''

beforeEach(() => {
  names = { [ONE]: 'Field Notes', [TWO]: 'The Ledger', [AWAY]: 'Harbour' }
  known = new Map([[ONE, null], [TWO, null]])
  bought.length = pointed.length = toasts.length = 0
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

test('claiming a second handle while the sheet is open is a claim of that one', async () => {
  await draw({ mode: 'claim', handle: 'first', seedUid: ONE })
  expect(field().value).toBe('first')
  await draw({ mode: 'claim', handle: 'second', seedUid: ONE })
  expect(field().value).toBe('second')
  await press(button('Claim for $10')!)
  expect(bought).toEqual([{ handle: 'second', seedUid: ONE }])
})

test('the page it was opened from is chosen, and a late name never replaces another pick', async () => {
  names = { [TWO]: 'The Ledger' }
  const intent: HandleSheetIntent = { mode: 'claim', handle: 'ada', seedUid: ONE }
  await draw(intent)
  expect(picked()).toEqual([true, false])
  await press(radios()[1]!)
  names = { [ONE]: 'Field Notes', [TWO]: 'The Ledger' }
  await draw({ ...intent })
  expect(picked()).toEqual([false, true])
})

test('a page to open that isn’t on the host isn’t chosen', async () => {
  known.set(ONE, 1_797_000_000)
  await draw({ mode: 'claim', handle: 'ada', seedUid: ONE })
  expect(picked()).not.toContain(true)
  expect(button('Claim for $10')!.disabled).toBe(true)
})

test('pointing elsewhere spends a change and offers Undo', async () => {
  await draw({ mode: 'point', row: row(ONE) })
  expect(said()).toContain('3 of 3 changes left this year.')
  expect(button('Point here')!.disabled).toBe(true)
  await press(radios()[1]!)
  await press(button('Point here')!)
  expect(pointed).toEqual([TWO])
  expect(toasts).toEqual([{ text: '@ada now opens The Ledger. Readers see it within a minute.', undo: true }])
})

test('away from a page that is gone: free, and no Undo, since the API won’t point back', async () => {
  known.set(AWAY, 1_797_000_000)
  await draw({ mode: 'point', row: row(AWAY, 0) })
  expect(said()).not.toContain('changes left')
  await press(radios()[0]!)
  await press(button('Point here')!)
  expect(pointed).toEqual([ONE])
  expect(toasts).toEqual([{ text: '@ada now opens Field Notes. Readers see it within a minute.', undo: false }])
})

test('no changes left: the page is fixed text and nothing can be pointed (0303)', async () => {
  await draw({ mode: 'point', row: row(ONE, 0) })
  expect(said()).toContain('Field Notes')
  expect(said()).toContain('This handle can open a different page again on')
  expect(radios()).toEqual([])
  expect(button('Point here')).toBeUndefined()
})

test('no changes left and a page this device doesn’t have stays blocked, and says only that', async () => {
  await draw({ mode: 'point', row: row(AWAY, 0) })
  expect(said()).toContain('This device doesn’t have its page.')
  expect(said()).not.toContain('Not found')
  expect(radios()).toEqual([])
  expect(button('Point here')).toBeUndefined()
})

test('a page this device doesn’t have still counts the change', async () => {
  await draw({ mode: 'point', row: row(AWAY, 2) })
  expect(said()).toContain('2 of 3 changes left this year.')
  await press(radios()[0]!)
  await press(button('Point here')!)
  expect(toasts[0]!.undo).toBe(true)
})
