// The count that decides whether Publish shows is taken against the values the last published
// version was sealed with. The hook's loader saves them; rendering only reads, and never shows a
// count taken against anything else.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

let rendering = false
const writes: { key: string; rendering: boolean }[] = []
const stored = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push({ key, rendering })
      stored.set(key, value)
    },
  },
})

type Diff = {
  pendingProperties: { propertyName: string; currentValue: string | null; previousPublishedValue: string | null }[]
  lastPublishedVersionUid: string | null
  lastVersionPublishedAt: number | null
}
const V1 = '0x' + '1'.repeat(64)
const V2 = '0x' + '2'.repeat(64)
const V3 = '0x' + '3'.repeat(64)
/** What the SDK answers for each seed: a title whose row has no published value. */
const seeds: Record<string, Diff> = {}
const title = (versionUid: string | null, currentValue: string): Diff => ({
  pendingProperties: [{ propertyName: 'title', currentValue, previousPublishedValue: null }],
  lastPublishedVersionUid: versionUid,
  lastVersionPublishedAt: null,
})

mock.module('@seedprotocol/react', () => ({ useLiveQuery: () => undefined }))
mock.module('@seedprotocol/sdk', () => ({
  BaseDb: { isAppDbReady: () => false },
  metadata: {},
  getPublishPendingDiff: async ({ seedLocalId, seedUid }: { seedLocalId?: string; seedUid?: string }) =>
    structuredClone(seeds[(seedLocalId || seedUid)!]),
  getSeedPublishState: async () => ({ status: 'onchain' }),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { readPublishValueBaseline, writePublishValueBaseline } = await import('~/helpers/publishValueBaseline')
const { usePublishPendingDiff } = await import('./usePublishPendingDiff')

type Shown = { version: string | null; count: number }
/** Every render, in order. */
let shown: Shown[] = []
let hook: ReturnType<typeof usePublishPendingDiff>
const Harness = ({ seedLocalId }: { seedLocalId: string }) => {
  rendering = true
  hook = usePublishPendingDiff({ seedLocalId })
  rendering = false
  shown.push({ version: hook.pendingDiff.lastPublishedVersionUid, count: hook.pendingValueChangeCount })
  return null
}

let root: ReturnType<typeof createRoot> | null = null
const settle = () => new Promise<void>((r) => setTimeout(r, 60))
async function show(seedLocalId: string) {
  root ??= createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness, { seedLocalId })))
  // The load starts in an effect and waits a moment to share its read.
  await act(settle)
}
const refresh = () => act(async () => hook.refreshPendingDiff())

afterEach(() => {
  act(() => root?.unmount())
  root = null
  shown = []
  writes.length = 0
  stored.clear()
})

test('a new version counts zero from its first render, and its values are saved outside render', async () => {
  seeds.a = title(V1, 'Harbour')
  await show('a')
  expect(shown.filter((s) => s.version === V1).map((s) => s.count)).not.toContain(1)
  expect(hook.pendingValueChangeCount).toBe(0)
  expect(readPublishValueBaseline('a')).toEqual({ versionUid: V1, values: { title: 'Harbour' } })

  seeds.a = title(V1, 'Harbour, moved')
  await refresh()
  expect(hook.pendingValueChangeCount).toBe(1)

  // Publish lands: the edit is what the new version holds.
  seeds.a = title(V2, 'Harbour, moved')
  shown = []
  await refresh()
  expect(shown.filter((s) => s.version === V2).length).toBeGreaterThan(0)
  expect(shown.filter((s) => s.version === V2).every((s) => s.count === 0)).toBe(true)
  expect(readPublishValueBaseline('a')).toEqual({ versionUid: V2, values: { title: 'Harbour, moved' } })

  expect(writes).toEqual([
    { key: 'permapress:publishBaseline:a', rendering: false },
    { key: 'permapress:publishBaseline:a', rendering: false },
  ])
})

test('a baseline already saved for this version is used, not overwritten', async () => {
  writePublishValueBaseline('a', { versionUid: V1, values: { title: 'Harbour' } })
  writes.length = 0
  seeds.a = title(V1, 'Harbour, moved')
  await show('a')
  expect(shown.filter((s) => s.version === V1).every((s) => s.count === 1)).toBe(true)
  expect(writes).toEqual([])
})

test('switching to another seed leaves its saved baseline, so its edits still count', async () => {
  // The first renders after the switch still hold the previous seed's diff.
  writePublishValueBaseline('b', { versionUid: V3, values: { title: 'Tender' } })
  seeds.a = title(V1, 'Harbour')
  seeds.b = title(V3, 'Tender, edited')
  await show('a')
  await show('b')
  expect(hook.pendingValueChangeCount).toBe(1)
  expect(readPublishValueBaseline('b')).toEqual({ versionUid: V3, values: { title: 'Tender' } })
})

test('a seed never published has no baseline, so what it holds counts', async () => {
  seeds.a = title(null, 'Harbour')
  await show('a')
  expect(hook.pendingValueChangeCount).toBe(1)
  expect(hook.publishValueBaseline).toBeNull()
  expect(writes).toEqual([])
})
