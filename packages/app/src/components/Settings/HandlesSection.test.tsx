// Settings › Handles on the way back from Checkout, and after a failed read.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ComponentProps } from 'react'

const BACK = 'http://localhost/settings/handles?billing=success&handle=ada&seedUid=0x1'
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: BACK })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

let account: { address: string } | undefined
let token: string | null = null
const signs = 'fresh'
let holder: 'me' | 'other' | 'nobody' = 'me'
/** What this device knows of the handle's page: when it was unpublished, null for on the host. */
let page: number | null | undefined
let reading = false
let listFails = false
const asked: string[] = []
const toasts: string[] = []

mock.module('~/wallet', () => ({ useWalletSession: () => account ?? null }))
mock.module('~/billing/BillingSessionContext', () => ({
  // As BillingSessionProvider: no session without a wallet.
  useBillingSession: () => ({
    token,
    status: null,
    error: null,
    ensureSession: async () => {
      if (!account) return null
      if (!token) token = signs
      return token
    },
  }),
}))
mock.module('~/helpers/handlesApi', () => ({
  isRefusal: () => false,
  retireHandle: async () => ({}),
  checkHandle: async () => ({ handle: 'ada', answer: holder === 'nobody' ? 'available' : 'taken', reason: null }),
  fetchHandles: async (t: string) => {
    asked.push(t)
    if (listFails) throw new Error('down')
    const mine = holder === 'me' && t === signs
    return {
      handles: mine ? [{ handle: 'ada', seedUid: '0x1', kind: 'bought', schema: 'identity', retiredAt: null }] : [],
      included: 0,
      used: 0,
      purchaseAvailable: true,
    }
  },
}))
mock.module('~/helpers/toast', () => ({ outcomeToast: (t: string) => toasts.push(t), failureToast: () => {} }))
mock.module('~/hooks/useOwnedList', () => ({ useOwnedItems: () => ({ items: [], isLoading: false }) }))
mock.module('~/helpers/easSync', () => ({ useEasSyncInProgress: () => false, useEasPullOnView: () => {} }))
mock.module('~/hooks/useRevokedSeeds', () => ({
  useRevokedSeeds: () => new Map(),
  useSeedRevocations: () => ({ answered: !reading, known: new Map(page === undefined || reading ? [] : [['0x1', page]]) }),
}))
mock.module('~/components/Handles/HandleSheet', () => ({
  HandleSheet: ({ intent }: { intent: unknown }) => (intent ? <p>sheet open</p> : null),
}))
mock.module('~/components/Handles/RetireHandleDialog', () => ({ default: () => null }))
mock.module('~/components/Handles/parts', () => ({
  HANDLE_HOST: 'host',
  HandleAddress: ({ handle }: ComponentProps<'span'> & { handle: string }) => <span>@{handle}</span>,
  HandleField: () => null,
  TargetMark: () => null,
  useHandleCheck: () => ({ value: '', setValue: () => {}, verdict: { kind: 'empty' } }),
  handlePage: (row: { seedUid: string; schema: string }) => ({ schema: row.schema, item: { seedUid: row.seedUid } }),
  useTargetFacts: (target: unknown) =>
    target ? { name: 'Ada', address: null, accent: '' } : { name: null, address: null, accent: null },
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: HandlesSection } = await import('./HandlesSection')

let root: ReturnType<typeof createRoot>
let host: HTMLElement
let entry: string
const draw = () =>
  act(async () => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <HandlesSection />
      </MemoryRouter>,
    )
    await new Promise((resolve) => setTimeout(resolve, 5))
  })

const warn = console.warn
beforeEach(() => {
  console.warn = () => {}
  account = { address: '0xada' }
  token = null
  holder = 'me'
  listFails = false
  page = null
  reading = false
  asked.length = 0
  toasts.length = 0
  entry = BACK.replace('http://localhost', '')
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  console.warn = warn
})

test('a session signed on the way back is the one the list is read with', async () => {
  await draw()
  await draw()
  expect(asked).toContain('fresh')
  expect(toasts).toEqual(['@ada now opens its page. It’s yours for good.'])
  expect(host.textContent).toContain('@ada')
})

test('a return that arrives before the wallet connects waits for it', async () => {
  account = undefined
  await draw()
  expect(asked).toEqual([])
  account = { address: '0xada' }
  await draw()
  await draw()
  expect(toasts).toEqual(['@ada now opens its page. It’s yours for good.'])
})

test('someone else’s claim is said, and the sheet opens to choose another', async () => {
  token = 'fresh'
  holder = 'other'
  await draw()
  expect(toasts).toEqual(['Someone claimed @ada first. Your $10 is refunded; choose another.'])
  expect(host.textContent).toContain('sheet open')
})

test('a canceled Checkout says so without a wallet', async () => {
  account = undefined
  entry = '/settings/handles?billing=cancel'
  await draw()
  expect(toasts).toEqual(['Checkout canceled. Nothing was charged.'])
})

test('with no list, a failed read is the tab', async () => {
  token = 'fresh'
  listFails = true
  entry = '/settings/handles'
  await draw()
  expect(host.textContent).toBe('Couldn’t load your handles. Reload to try again.')
})

const tab = async () => {
  token = 'fresh'
  entry = '/settings/handles'
  await draw()
  return host.textContent
}

test('a row whose page is on the host opens it, in Trash here or not', async () => {
  expect(await tab()).toContain('Opens Ada’s identity page')
  expect(host.textContent).toContain('Point elsewhere')
})

test('a row whose page was unpublished says readers get Not found', async () => {
  page = 1_797_000_000
  expect(await tab()).toContain('Opened Ada’s identity page, which isn’t on the host any more. Readers get Not found.')
  expect(host.textContent).toContain('Point at another page')
})

test('a row whose page this device doesn’t have says only that', async () => {
  page = undefined
  expect(await tab()).toContain('This device doesn’t have its page')
  expect(host.textContent).not.toContain('Not found')
  expect(host.textContent).toContain('Point elsewhere')
})

test('nothing is said of a page before the device has answered', async () => {
  reading = true
  expect(await tab()).toContain('Loading…')
})

/** Comes back from Checkout and polls without the pauses until the outcome is said. A fixed wait
 *  runs out on a busy machine, and the late toast lands in the next test. */
const polls = async () => {
  const timeout = dom.window.setTimeout
  dom.window.setTimeout = ((fn: () => void) => timeout(fn, 0)) as never
  token = 'fresh'
  holder = 'nobody'
  try {
    await draw()
    const deadline = Date.now() + 4000
    while (toasts.length === 0 && Date.now() < deadline) {
      await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))))
    }
  } finally {
    dom.window.setTimeout = timeout
  }
}

test('back from Checkout, a page this device doesn’t have is never a refund', async () => {
  page = undefined
  await polls()
  expect(toasts).toEqual(['Payment received. @ada isn’t claimed yet; reload in a minute to see it.'])
})

test('back from Checkout, a page that was unpublished is', async () => {
  page = 1_797_000_000
  await polls()
  expect(toasts).toEqual(['@ada can’t open that page any more, so your $10 is refunded. Choose a page.'])
})
