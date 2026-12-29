// The confirm keeps each record's quote for its run, and forgets an earlier run's when it has none (0129).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'
import type { FeedMapConfirmCopy } from '~/helpers/feedMapFirstPublish'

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

let quoted: boolean
const rates = await import('~/helpers/publishMarketRates')
mock.module('~/helpers/publishMarketRates', () => ({
  ...rates,
  estimateHostPublishCost: async () => {
    if (!quoted) throw new Error('no quote')
    return { evm: { eth: '0', usd: 0.12, userPays: true }, prices: { ethUsd: 0, arUsd: 0 } }
  },
}))
const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>
mock.module('~/components/ui/dialog', () => ({ Dialog: Pass, DialogContent: Pass, DialogTitle: Pass }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { readPublishCost, rememberPublishCost } = await import('~/helpers/publishCostRunSnapshot')
const { default: FeedMapPublishConfirm } = await import('./FeedMapPublishConfirm')

const copy = {
  needsConfirm: true,
  title: 'Publish Field Notes?',
  body: [],
  confirmLabel: 'Publish',
  records: [{ seedLocalId: 'pub-1', name: 'Field Notes', kind: 'publication' }],
} as unknown as FeedMapConfirmCopy
const items = [{ seedLocalId: 'pub-1' }] as never[]

let root: ReturnType<typeof createRoot>
let atStart: (number | undefined)[]
async function confirm() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      <FeedMapPublishConfirm
        open
        copy={copy}
        items={items}
        needs="tab"
        onCancel={() => {}}
        onConfirm={() => atStart.push(readPublishCost('pub-1')?.youPay)}
      />,
    ),
  )
  await act(async () => void (await new Promise((done) => setTimeout(done, 5))))
  await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Publish')!.click())
}

beforeEach(() => {
  atStart = []
  rememberPublishCost('pub-1', { youPay: 0.99, networkUsd: 0.99 })
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('a record’s run keeps its quote', async () => {
  quoted = true
  await confirm()
  expect(atStart).toEqual([0.12])
})

test('with no quote, its run has no cost', async () => {
  quoted = false
  await confirm()
  expect(atStart).toEqual([undefined])
})
