// "This run · $x" is what the run going now was quoted, and nothing when it had no quote (0129).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { ReactNode } from 'react'
import type { PublishCostEstimate } from '@seedprotocol/publish'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})
Object.assign(dom.window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) })

/** What Seed's estimate says for each mode; null while it is worked out, or once it failed. */
let live: { patch: PublishCostEstimate | null; new_version: PublishCostEstimate | null }
const seed = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...seed,
  usePublishCostEstimate: (_item: unknown, { publishMode }: { publishMode: 'patch' | 'new_version' }) => ({
    estimate: live[publishMode],
    isStale: false,
    error: live[publishMode] ? null : new Error('no quote'),
    refresh: () => {},
  }),
}))
const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>
const Nothing = () => null
mock.module('~/components/ui/dropdown-menu', () => ({
  DropdownMenu: Pass,
  DropdownMenuTrigger: Nothing,
  DropdownMenuContent: Pass,
  DropdownMenuSeparator: Nothing,
  DropdownMenuItem: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
}))
mock.module('~/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? <div role="dialog">{children}</div> : null),
  DialogClose: Pass,
  DialogContent: Pass,
  DialogTitle: Pass,
  DialogDescription: Pass,
}))
mock.module('~/components/ui/popover', () => ({
  Popover: ({ open, children }: { open?: boolean; children: ReactNode }) => <div data-open={open}>{children}</div>,
  PopoverAnchor: Pass,
  PopoverTrigger: Pass,
  PopoverContent: Pass,
}))
mock.module('~/components/PublishProcess/PublishCostFact', () => ({ default: Nothing }))
mock.module('~/components/PublishProcess/PublishRunControl', () => ({
  default: Nothing,
  SHEET_BELOW_WIDTH: 640,
  usePreferSheet: () => false,
}))
mock.module('~/components/PublishProcess/RunsGuest', () => ({ default: Nothing }))
mock.module('~/components/Preview/PreviewGuest', () => ({ default: Nothing }))
mock.module('~/components/Seed/OpenEasAttestationMenuItem', () => ({ default: Nothing }))
mock.module('~/hooks/useRunHold', () => ({ useRunHold: () => undefined }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { readPublishCost, rememberPublishCost } = await import('~/helpers/publishCostRunSnapshot')
const { default: PublishHeadActions } = await import('./PublishHeadActions')

const quote = (usd: number, requiresConfirm = false) =>
  ({
    work: {},
    evm: { eth: '0', usd, userPays: true },
    prices: { ethUsd: 0, arUsd: 0 },
    upload: { uploadBytes: 1, maxUploadBytes: 9, uploadSeconds: 1, uplinkBitsPerSecond: 1e6, requiresConfirm, tooLarge: false },
  }) as unknown as PublishCostEstimate

/** What the inspector would show as the run starts. */
let atStart: (number | undefined)[]
const starts = () => atStart.push(readPublishCost('post-1')?.youPay)
let ask: { needed: boolean; render: (close: () => void, run: () => void) => ReactNode } | undefined

let root: ReturnType<typeof createRoot>
async function draw() {
  root ??= createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      <PublishHeadActions
        seedLocalId="post-1"
        kicker="Post · run"
        canPublish
        publishDisabled={false}
        showPublishPill
        publishButtonBusy={false}
        hasPublishedAnchor
        onPublish={starts}
        onNewVersion={starts}
        publishAsk={ask}
      />,
    ),
  )
}
const dialog = () => document.querySelector('[role="dialog"]')
const press = (label: string, within: ParentNode = document) =>
  act(async () => [...within.querySelectorAll('button')].find((b) => b.textContent === label)!.click())

beforeEach(() => {
  atStart = []
  ask = undefined
  live = { patch: quote(0.12), new_version: quote(0.4) }
  // An earlier run of the same record.
  rememberPublishCost('post-1', { youPay: 0.99, networkUsd: 0.99 })
})
afterEach(async () => {
  await act(async () => root.unmount())
  root = undefined as never
  document.body.innerHTML = ''
})

test('a run keeps the cost it was quoted', async () => {
  await draw()
  await press('Publish')
  expect(atStart).toEqual([0.12])
})

test('a run with no quote has no cost, not the last run’s', async () => {
  live.patch = null
  await draw()
  await press('Publish')
  expect(atStart).toEqual([undefined])
})

test('Cancel on the large upload question leaves the last run’s cost', async () => {
  live.patch = quote(0.12, true)
  await draw()
  await press('Publish')
  await press('Cancel', dialog()!)
  expect(atStart).toEqual([])
  expect(readPublishCost('post-1')?.youPay).toBe(0.99)
  await press('Publish')
  await press('Publish', dialog()!)
  expect(atStart).toEqual([0.12])
})

test('the question of who wrote it comes before the cost is kept', async () => {
  ask = { needed: true, render: (_close, run) => <button onClick={run}>Publish as Jane</button> }
  await draw()
  await press('Publish')
  expect(readPublishCost('post-1')?.youPay).toBe(0.99)
  await press('Publish as Jane')
  expect(atStart).toEqual([0.12])
})

test('New version keeps its own quote through the large upload question', async () => {
  live.new_version = quote(0.4, true)
  await draw()
  await press('New version')
  await press('Publish new version')
  expect(readPublishCost('post-1')?.youPay).toBe(0.99)
  // Its dialog closed, so the head's estimate is a patch's again.
  await press('Publish', dialog()!)
  expect(atStart).toEqual([0.4])
})

test('New version with no quote has no cost', async () => {
  live.new_version = null
  await draw()
  await press('New version')
  await press('Publish new version')
  expect(atStart).toEqual([undefined])
})
